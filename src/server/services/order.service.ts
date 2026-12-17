import "server-only";
import { asc, desc, eq, inArray, like } from "drizzle-orm";
import type { CreateOrderInput } from "@/features/pos/schemas";
import type {
  CheckoutResponse,
  ReceiptLineItem,
  ReceiptOrder,
} from "@/features/pos/types";
import { getServerEnv } from "@/lib/env";
import { addMinorUnits, multiplyMinorUnits } from "@/lib/money";
import type { AuthActor } from "@/server/auth/session";
import { getDb, type Database } from "@/server/db";
import {
  inventoryMovements,
  orderItems,
  orders,
  products,
  users,
} from "@/server/db/schema";
import {
  InsufficientStockError,
  NotFoundError,
  ValidationError,
} from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

type QueryExecutor = Pick<Database, "select">;

function getShopDateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}${month}${day}`;
}

async function generateReceiptNumber(
  executor: QueryExecutor,
  now: Date,
): Promise<string> {
  const { SHOP_TIMEZONE } = getServerEnv();
  const dateKey = getShopDateKey(now, SHOP_TIMEZONE);
  const prefix = `LC-${dateKey}-`;

  const [latest] = await executor
    .select({ receiptNumber: orders.receiptNumber })
    .from(orders)
    .where(like(orders.receiptNumber, `${prefix}%`))
    .orderBy(desc(orders.receiptNumber))
    .limit(1);

  let nextSequence = 1;
  if (latest) {
    const suffix = latest.receiptNumber.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      nextSequence = parsed + 1;
    }
  }

  return `${prefix}${String(nextSequence).padStart(4, "0")}`;
}

async function loadReceiptByOrderId(
  executor: QueryExecutor,
  orderId: number,
): Promise<ReceiptOrder> {
  const [orderRow] = await executor
    .select({
      id: orders.id,
      receiptNumber: orders.receiptNumber,
      status: orders.status,
      paymentMethod: orders.paymentMethod,
      subtotalCents: orders.subtotalCents,
      discountCents: orders.discountCents,
      totalCents: orders.totalCents,
      tenderedCents: orders.tenderedCents,
      changeCents: orders.changeCents,
      customerName: orders.customerName,
      notes: orders.notes,
      cashierName: users.fullName,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .innerJoin(users, eq(orders.cashierId, users.id))
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!orderRow) {
    throw new NotFoundError("Order receipt not found");
  }

  const itemRows = await executor
    .select({
      id: orderItems.id,
      productId: orderItems.productId,
      productSku: orderItems.productSku,
      productName: orderItems.productName,
      unitPriceCents: orderItems.unitPriceCents,
      quantity: orderItems.quantity,
      lineTotalCents: orderItems.lineTotalCents,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .orderBy(asc(orderItems.id));

  const items: ReceiptLineItem[] = itemRows.map((row) => ({ ...row }));

  return {
    id: orderRow.id,
    receiptNumber: orderRow.receiptNumber,
    status: orderRow.status,
    paymentMethod: orderRow.paymentMethod,
    subtotalCents: orderRow.subtotalCents,
    discountCents: orderRow.discountCents,
    totalCents: orderRow.totalCents,
    tenderedCents: orderRow.tenderedCents,
    changeCents: orderRow.changeCents,
    customerName: orderRow.customerName,
    notes: orderRow.notes,
    cashierName: orderRow.cashierName,
    createdAt: orderRow.createdAt.toISOString(),
    items,
  };
}

export async function getOrderReceipt(orderId: number): Promise<ReceiptOrder> {
  const db = getDb();
  return loadReceiptByOrderId(db, orderId);
}

/**
 * Idempotent, atomic POS checkout transaction:
 * 1. Checks orders.idempotency_key to safely handle double-clicks or network retries.
 * 2. Locks target product rows with SELECT ... FOR UPDATE ordered by product.id ASC.
 * 3. Validates active status & sufficient stock before deducting inventory.
 * 4. Snapshots product_sku, product_name, and unit_price_cents into order_items.
 * 5. Inserts order + items + inventory_movements + audit_logs in one atomic transaction.
 */
export async function createOrder(
  input: CreateOrderInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<CheckoutResponse> {
  const db = getDb();

  // Merge duplicate product lines and sort by productId ASC for deterministic row locking.
  const qtyByProductId = new Map<number, number>();
  for (const item of input.items) {
    qtyByProductId.set(
      item.productId,
      (qtyByProductId.get(item.productId) ?? 0) + item.quantity,
    );
  }
  const sortedProductIds = Array.from(qtyByProductId.keys()).sort(
    (a, b) => a - b,
  );

  return db.transaction(async (tx) => {
    // 1. Idempotency check
    const [existingOrder] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.idempotencyKey, input.idempotencyKey))
      .limit(1);

    if (existingOrder) {
      const receipt = await loadReceiptByOrderId(tx, existingOrder.id);
      return { receipt, idempotentReplay: true };
    }

    // 2. Pessimistic row lock sorted by product.id ASC (deadlock-safe)
    const lockedProducts = await tx
      .select()
      .from(products)
      .where(inArray(products.id, sortedProductIds))
      .orderBy(asc(products.id))
      .for("update");

    const productById = new Map(lockedProducts.map((p) => [p.id, p]));

    // 3. Validate availability and stock for every requested item
    const shortages: string[] = [];

    for (const productId of sortedProductIds) {
      const requestedQty = qtyByProductId.get(productId) ?? 0;
      const product = productById.get(productId);

      if (!product || !product.isActive || product.deletedAt !== null) {
        shortages.push(
          product
            ? `${product.name} is no longer available`
            : `Product #${productId} does not exist`,
        );
        continue;
      }

      if (product.stockQuantity < requestedQty) {
        shortages.push(
          `${product.name} (requested ${requestedQty}, only ${product.stockQuantity} left)`,
        );
      }
    }

    if (shortages.length > 0) {
      throw new InsufficientStockError(
        `Insufficient stock: ${shortages.join("; ")}`,
      );
    }

    // 4. Compute exact integer minor-unit financials
    const preparedLines = sortedProductIds.map((productId) => {
      const product = productById.get(productId)!;
      const quantity = qtyByProductId.get(productId)!;
      const lineTotalCents = multiplyMinorUnits(product.priceCents, quantity);
      return {
        product,
        quantity,
        lineTotalCents,
      };
    });

    const subtotalCents = addMinorUnits(
      ...preparedLines.map((line) => line.lineTotalCents),
    );

    if (input.discountCents > subtotalCents) {
      throw new ValidationError("Discount cannot exceed order subtotal", {
        discountCents: ["Discount exceeds subtotal"],
      });
    }

    const totalCents = subtotalCents - input.discountCents;
    const isCash = input.paymentMethod === "cash";
    const tenderedCents = isCash ? input.tenderedCents : totalCents;

    if (isCash && tenderedCents < totalCents) {
      throw new ValidationError("Tendered cash is less than the order total", {
        tenderedCents: ["Cash received is insufficient"],
      });
    }

    const changeCents = isCash ? tenderedCents - totalCents : 0;
    const now = new Date();
    const receiptNumber = await generateReceiptNumber(tx, now);

    // 5. Persist order, snapshotted items, stock deductions, movements, and audit log atomically
    const [insertedOrder] = await tx
      .insert(orders)
      .values({
        receiptNumber,
        idempotencyKey: input.idempotencyKey,
        cashierId: actor.id,
        status: "completed",
        paymentMethod: input.paymentMethod,
        subtotalCents,
        discountCents: input.discountCents,
        totalCents,
        tenderedCents,
        changeCents,
        customerName: input.customerName,
        notes: input.notes,
      })
      .$returningId();

    await tx.insert(orderItems).values(
      preparedLines.map(({ product, quantity, lineTotalCents }) => ({
        orderId: insertedOrder.id,
        productId: product.id,
        productSku: product.sku,
        productName: product.name,
        unitPriceCents: product.priceCents,
        quantity,
        lineTotalCents,
      })),
    );

    for (const { product, quantity } of preparedLines) {
      const stockBefore = product.stockQuantity;
      const stockAfter = stockBefore - quantity;

      await tx
        .update(products)
        .set({ stockQuantity: stockAfter })
        .where(eq(products.id, product.id));

      await tx.insert(inventoryMovements).values({
        productId: product.id,
        orderId: insertedOrder.id,
        actorId: actor.id,
        type: "sale",
        quantityDelta: -quantity,
        stockBefore,
        stockAfter,
        note: `POS sale ${receiptNumber}`,
      });
    }

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "orders",
      action: "checkout",
      entityId: insertedOrder.id,
      summary: `Completed POS order ${receiptNumber} (${preparedLines.reduce((s, l) => s + l.quantity, 0)} items)`,
      metadata: {
        receiptNumber,
        paymentMethod: input.paymentMethod,
        subtotalCents,
        discountCents: input.discountCents,
        totalCents,
        itemCount: preparedLines.length,
      },
      ipAddress,
    });

    const receipt = await loadReceiptByOrderId(tx, insertedOrder.id);
    return { receipt, idempotentReplay: false };
  });
}
