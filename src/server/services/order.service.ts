import "server-only";
import { and, asc, desc, eq, gte, inArray, like, lt, or, sql } from "drizzle-orm";
import {
  allocateBoxLineTotalCents,
  calculateCookieBoxUnitPriceCents,
} from "@/features/cookie-boxes/lib/pricing";
import type { OrderListQuery } from "@/features/orders/schemas";
import type {
  OrderHistoryItem,
  OrderHistoryResponse,
} from "@/features/orders/types";
import type { CreateOrderInput } from "@/features/pos/schemas";
import type {
  CheckoutResponse,
  ReceiptBoxFlavor,
  ReceiptBoxLine,
  ReceiptLineItem,
  ReceiptOrder,
} from "@/features/pos/types";
import { resolveBusinessDateBounds } from "@/lib/date-range";
import { getServerEnv } from "@/lib/env";
import { addMinorUnits, multiplyMinorUnits } from "@/lib/money";
import type { AuthActor } from "@/server/auth/session";
import { getDb, type Database } from "@/server/db";
import {
  categories,
  cookieBoxes,
  inventoryMovements,
  orderBoxes,
  orderItems,
  orders,
  products,
  users,
} from "@/server/db/schema";
import {
  ConflictError,
  InsufficientStockError,
  NotFoundError,
  ValidationError,
} from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

type QueryExecutor = Pick<Database, "select">;
export type OrderTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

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

  const [boxRows, itemRows] = await Promise.all([
    executor
      .select({
        id: orderBoxes.id,
        cookieBoxId: orderBoxes.cookieBoxId,
        boxName: orderBoxes.boxName,
        capacity: orderBoxes.capacity,
        pricingMode: orderBoxes.pricingMode,
        quantity: orderBoxes.quantity,
        unitPriceCents: orderBoxes.unitPriceCents,
        lineTotalCents: orderBoxes.lineTotalCents,
      })
      .from(orderBoxes)
      .where(eq(orderBoxes.orderId, orderId))
      .orderBy(asc(orderBoxes.id)),
    executor
      .select({
        id: orderItems.id,
        orderBoxId: orderItems.orderBoxId,
        productId: orderItems.productId,
        productSku: orderItems.productSku,
        productName: orderItems.productName,
        unitPriceCents: orderItems.unitPriceCents,
        quantity: orderItems.quantity,
        lineTotalCents: orderItems.lineTotalCents,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItems.id)),
  ]);

  const items: ReceiptLineItem[] = [];
  const flavorRowsByBoxId = new Map<number, typeof itemRows>();

  for (const row of itemRows) {
    if (row.orderBoxId === null) {
      items.push({
        id: row.id,
        productId: row.productId,
        productSku: row.productSku,
        productName: row.productName,
        unitPriceCents: row.unitPriceCents,
        quantity: row.quantity,
        lineTotalCents: row.lineTotalCents,
      });
    } else {
      const list = flavorRowsByBoxId.get(row.orderBoxId) ?? [];
      list.push(row);
      flavorRowsByBoxId.set(row.orderBoxId, list);
    }
  }

  const boxes: ReceiptBoxLine[] = boxRows.map((box) => {
    const childRows = flavorRowsByBoxId.get(box.id) ?? [];
    const flavors: ReceiptBoxFlavor[] = childRows.map((child) => ({
      productId: child.productId,
      productSku: child.productSku,
      productName: child.productName,
      quantityPerBox: Math.max(1, Math.round(child.quantity / box.quantity)),
      totalQuantity: child.quantity,
    }));

    return {
      id: box.id,
      cookieBoxId: box.cookieBoxId,
      boxName: box.boxName,
      capacity: box.capacity,
      pricingMode: box.pricingMode,
      quantity: box.quantity,
      unitPriceCents: box.unitPriceCents,
      lineTotalCents: box.lineTotalCents,
      flavors,
    };
  });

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
    boxes,
  };
}

export async function getOrderReceipt(orderId: number): Promise<ReceiptOrder> {
  const db = getDb();
  return loadReceiptByOrderId(db, orderId);
}

export async function listOrders(
  query: OrderListQuery,
): Promise<OrderHistoryResponse> {
  const db = getDb();
  const { SHOP_TIMEZONE } = getServerEnv();
  const { startUtc, endUtcExclusive } = resolveBusinessDateBounds(
    query.from,
    query.to,
    SHOP_TIMEZONE,
  );

  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        like(orders.receiptNumber, pattern),
        like(orders.customerName, pattern),
      ),
    );
  }

  if (query.status !== "all") {
    conditions.push(eq(orders.status, query.status));
  }

  if (query.paymentMethod !== "all") {
    conditions.push(eq(orders.paymentMethod, query.paymentMethod));
  }

  if (startUtc) {
    conditions.push(gte(orders.createdAt, startUtc));
  }

  if (endUtcExclusive) {
    conditions.push(lt(orders.createdAt, endUtcExclusive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (query.page - 1) * query.pageSize;

  const [countResult, orderRows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)` })
      .from(orders)
      .where(whereClause),
    db
      .select({
        id: orders.id,
        receiptNumber: orders.receiptNumber,
        status: orders.status,
        paymentMethod: orders.paymentMethod,
        subtotalCents: orders.subtotalCents,
        discountCents: orders.discountCents,
        totalCents: orders.totalCents,
        customerName: orders.customerName,
        cashierName: users.fullName,
        voidReason: orders.voidReason,
        voidedAt: orders.voidedAt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(users, eq(orders.cashierId, users.id))
      .where(whereClause)
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(query.pageSize)
      .offset(offset),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  const orderIds = orderRows.map((row) => row.id);
  const itemCounts = new Map<number, number>();

  if (orderIds.length > 0) {
    const qtyRows = await db
      .select({
        orderId: orderItems.orderId,
        qty: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`,
      })
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds))
      .groupBy(orderItems.orderId);

    for (const row of qtyRows) {
      itemCounts.set(row.orderId, Number(row.qty));
    }
  }

  const items: OrderHistoryItem[] = orderRows.map((row) => ({
    id: row.id,
    receiptNumber: row.receiptNumber,
    status: row.status,
    paymentMethod: row.paymentMethod,
    itemCount: itemCounts.get(row.id) ?? 0,
    subtotalCents: row.subtotalCents,
    discountCents: row.discountCents,
    totalCents: row.totalCents,
    customerName: row.customerName,
    cashierName: row.cashierName,
    voidReason: row.voidReason,
    voidedAt: row.voidedAt ? row.voidedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

/**
 * Atomically voids a completed order, restores deducted inventory with row locks,
 * records `void_restore` inventory movements, and appends an immutable audit log.
 */
export async function voidOrder(
  orderId: number,
  reason: string,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ReceiptOrder> {
  const db = getDb();

  await db.transaction(async (tx) => {
    const [lockedOrder] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update")
      .limit(1);

    if (!lockedOrder) {
      throw new NotFoundError("Order not found");
    }

    if (lockedOrder.status === "voided") {
      throw new ConflictError(
        `Order ${lockedOrder.receiptNumber} has already been voided`,
      );
    }

    const items = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));

    const restoreByProductId = new Map<number, number>();
    for (const item of items) {
      restoreByProductId.set(
        item.productId,
        (restoreByProductId.get(item.productId) ?? 0) + item.quantity,
      );
    }

    const sortedProductIds = Array.from(restoreByProductId.keys()).sort(
      (a, b) => a - b,
    );

    if (sortedProductIds.length > 0) {
      const lockedProducts = await tx
        .select()
        .from(products)
        .where(inArray(products.id, sortedProductIds))
        .orderBy(asc(products.id))
        .for("update");

      for (const product of lockedProducts) {
        const restoreQty = restoreByProductId.get(product.id) ?? 0;
        if (restoreQty <= 0) continue;

        const stockBefore = product.stockQuantity;
        const stockAfter = stockBefore + restoreQty;

        await tx
          .update(products)
          .set({ stockQuantity: stockAfter })
          .where(eq(products.id, product.id));

        await tx.insert(inventoryMovements).values({
          productId: product.id,
          orderId,
          actorId: actor.id,
          type: "void_restore",
          quantityDelta: restoreQty,
          stockBefore,
          stockAfter,
          note: `Voided ${lockedOrder.receiptNumber}: ${reason}`,
        });
      }
    }

    await tx
      .update(orders)
      .set({
        status: "voided",
        voidedById: actor.id,
        voidReason: reason,
        voidedAt: new Date(),
      })
      .where(eq(orders.id, orderId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "orders",
      action: "void",
      entityId: orderId,
      summary: `Voided order ${lockedOrder.receiptNumber} (${reason})`,
      metadata: {
        receiptNumber: lockedOrder.receiptNumber,
        totalCents: lockedOrder.totalCents,
        reason,
      },
      ipAddress,
    });
  });

  return getOrderReceipt(orderId);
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
  return db.transaction((tx) =>
    createOrderInTransaction(tx, input, actor, ipAddress),
  );
}

/**
 * Executes the idempotent, row-locked checkout flow inside an existing transaction.
 * Shared by POS checkout and Delivery schedule completion.
 */
export async function createOrderInTransaction(
  tx: OrderTransaction,
  input: CreateOrderInput,
  actor: AuthActor,
  ipAddress: string | null,
  options?: { exactTender?: boolean },
): Promise<CheckoutResponse> {
  // Merge duplicate loose product lines.
  const looseQtyByProductId = new Map<number, number>();
  for (const item of input.items) {
    looseQtyByProductId.set(
      item.productId,
      (looseQtyByProductId.get(item.productId) ?? 0) + item.quantity,
    );
  }

  // Normalize each requested cookie box by merging duplicate flavor entries per box.
  const normalizedBoxes = input.boxes.map((box) => {
    const flavorMap = new Map<number, number>();
    for (const flavor of box.flavors) {
      flavorMap.set(
        flavor.productId,
        (flavorMap.get(flavor.productId) ?? 0) + flavor.quantity,
      );
    }
    return {
      cookieBoxId: box.cookieBoxId,
      quantity: box.quantity,
      flavors: Array.from(flavorMap.entries())
        .sort(([a], [b]) => a - b)
        .map(([productId, quantityPerBox]) => ({ productId, quantityPerBox })),
    };
  });

  // Compute total combined demand per productId across loose items + all cookie boxes.
  const totalQtyByProductId = new Map<number, number>(looseQtyByProductId);
  const boxFlavorProductIds = new Set<number>();

  for (const box of normalizedBoxes) {
    for (const flavor of box.flavors) {
      boxFlavorProductIds.add(flavor.productId);
      const totalNeeded = flavor.quantityPerBox * box.quantity;
      totalQtyByProductId.set(
        flavor.productId,
        (totalQtyByProductId.get(flavor.productId) ?? 0) + totalNeeded,
      );
    }
  }

  const sortedProductIds = Array.from(totalQtyByProductId.keys()).sort(
    (a, b) => a - b,
  );
  const sortedLooseProductIds = Array.from(looseQtyByProductId.keys()).sort(
    (a, b) => a - b,
  );
  const uniqueBoxPresetIds = Array.from(
    new Set(normalizedBoxes.map((b) => b.cookieBoxId)),
  );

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

    // 2. Validate cookie box presets (when any boxes are ordered)
    const presetById = new Map<number, typeof cookieBoxes.$inferSelect>();
    if (uniqueBoxPresetIds.length > 0) {
      const presetRows = await tx
        .select()
        .from(cookieBoxes)
        .where(inArray(cookieBoxes.id, uniqueBoxPresetIds));

      for (const row of presetRows) {
        presetById.set(row.id, row);
      }

      for (const box of normalizedBoxes) {
        const preset = presetById.get(box.cookieBoxId);
        if (!preset || !preset.isActive || preset.deletedAt !== null) {
          throw new ValidationError(
            preset
              ? `Cookie box "${preset.name}" is no longer available`
              : `Cookie box #${box.cookieBoxId} does not exist`,
          );
        }

        const totalCookiesInBox = box.flavors.reduce(
          (sum, f) => sum + f.quantityPerBox,
          0,
        );
        if (totalCookiesInBox !== preset.capacity) {
          throw new ValidationError(
            `${preset.name} requires exactly ${preset.capacity} cookies (received ${totalCookiesInBox})`,
          );
        }

        if (preset.maxPerFlavor !== null) {
          for (const flavor of box.flavors) {
            if (flavor.quantityPerBox > preset.maxPerFlavor) {
              throw new ValidationError(
                `${preset.name} allows at most ${preset.maxPerFlavor} cookies per flavor`,
              );
            }
          }
        }
      }
    }

    // 3. Pessimistic row lock sorted by product.id ASC (deadlock-safe)
    const lockedProducts = await tx
      .select()
      .from(products)
      .where(inArray(products.id, sortedProductIds))
      .orderBy(asc(products.id))
      .for("update");

    const productById = new Map(lockedProducts.map((p) => [p.id, p]));

    // Confirm cookie box flavors belong to the active Cookies category
    if (boxFlavorProductIds.size > 0) {
      const [cookiesCategory] = await tx
        .select({ id: categories.id, isActive: categories.isActive })
        .from(categories)
        .where(eq(categories.slug, "cookies"))
        .limit(1);

      if (!cookiesCategory || !cookiesCategory.isActive) {
        throw new ValidationError(
          "Cookie boxes are currently unavailable while Cookies is hidden",
        );
      }

      for (const flavorProductId of boxFlavorProductIds) {
        const product = productById.get(flavorProductId);
        if (product && product.categoryId !== cookiesCategory.id) {
          throw new ValidationError(
            `Only cookies can be added to a cookie box ("${product.name}" is not a cookie)`,
          );
        }
      }
    }

    // 4. Validate availability and combined stock for every requested product
    const shortages: string[] = [];

    for (const productId of sortedProductIds) {
      const requestedQty = totalQtyByProductId.get(productId) ?? 0;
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

    // 5. Compute exact integer minor-unit financials (server-authoritative)
    const preparedLooseLines = sortedLooseProductIds.map((productId) => {
      const product = productById.get(productId)!;
      const quantity = looseQtyByProductId.get(productId)!;
      const lineTotalCents = multiplyMinorUnits(product.priceCents, quantity);
      return {
        product,
        quantity,
        lineTotalCents,
      };
    });

    const preparedBoxes = normalizedBoxes.map((box) => {
      const preset = presetById.get(box.cookieBoxId)!;
      const flavorPricingLines = box.flavors.map((flavor) => {
        const product = productById.get(flavor.productId)!;
        return {
          product,
          quantityPerBox: flavor.quantityPerBox,
          totalQuantity: flavor.quantityPerBox * box.quantity,
        };
      });

      const unitPriceCents = calculateCookieBoxUnitPriceCents(
        preset,
        flavorPricingLines.map((f) => ({
          productId: f.product.id,
          unitPriceCents: f.product.priceCents,
          quantity: f.quantityPerBox,
        })),
      );
      const lineTotalCents = multiplyMinorUnits(unitPriceCents, box.quantity);
      const allocatedFlavorTotals = allocateBoxLineTotalCents(
        lineTotalCents,
        flavorPricingLines.map((f) => ({
          unitPriceCents: f.product.priceCents,
          totalQuantity: f.totalQuantity,
        })),
      );

      return {
        preset,
        quantity: box.quantity,
        unitPriceCents,
        lineTotalCents,
        flavors: flavorPricingLines.map((f, index) => ({
          ...f,
          allocatedLineTotalCents: allocatedFlavorTotals[index] ?? 0,
        })),
      };
    });

    const subtotalCents = addMinorUnits(
      ...preparedLooseLines.map((line) => line.lineTotalCents),
      ...preparedBoxes.map((box) => box.lineTotalCents),
    );

    if (input.discountCents > subtotalCents) {
      throw new ValidationError("Discount cannot exceed order subtotal", {
        discountCents: ["Discount exceeds subtotal"],
      });
    }

    const totalCents = subtotalCents - input.discountCents;
    const isCash = input.paymentMethod === "cash";
    const tenderedCents =
      isCash && !options?.exactTender ? input.tenderedCents : totalCents;

    if (isCash && tenderedCents < totalCents) {
      throw new ValidationError("Tendered cash is less than the order total", {
        tenderedCents: ["Cash received is insufficient"],
      });
    }

    const changeCents = isCash ? tenderedCents - totalCents : 0;
    const now = new Date();
    const receiptNumber = await generateReceiptNumber(tx, now);

    // 6. Persist order, boxes, snapshotted items, stock deductions, movements, and audit log atomically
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

    if (preparedLooseLines.length > 0) {
      await tx.insert(orderItems).values(
        preparedLooseLines.map(({ product, quantity, lineTotalCents }) => ({
          orderId: insertedOrder.id,
          orderBoxId: null,
          productId: product.id,
          productSku: product.sku,
          productName: product.name,
          unitPriceCents: product.priceCents,
          quantity,
          lineTotalCents,
        })),
      );
    }

    for (const box of preparedBoxes) {
      const [insertedBox] = await tx
        .insert(orderBoxes)
        .values({
          orderId: insertedOrder.id,
          cookieBoxId: box.preset.id,
          boxName: box.preset.name,
          capacity: box.preset.capacity,
          pricingMode: box.preset.pricingMode,
          quantity: box.quantity,
          unitPriceCents: box.unitPriceCents,
          lineTotalCents: box.lineTotalCents,
        })
        .$returningId();

      await tx.insert(orderItems).values(
        box.flavors.map(({ product, totalQuantity, allocatedLineTotalCents }) => ({
          orderId: insertedOrder.id,
          orderBoxId: insertedBox.id,
          productId: product.id,
          productSku: product.sku,
          productName: product.name,
          unitPriceCents: product.priceCents,
          quantity: totalQuantity,
          lineTotalCents: allocatedLineTotalCents,
        })),
      );
    }

    for (const productId of sortedProductIds) {
      const product = productById.get(productId)!;
      const deductedQty = totalQtyByProductId.get(productId)!;
      const looseQty = looseQtyByProductId.get(productId) ?? 0;
      const boxedQty = deductedQty - looseQty;

      const stockBefore = product.stockQuantity;
      const stockAfter = stockBefore - deductedQty;

      await tx
        .update(products)
        .set({ stockQuantity: stockAfter })
        .where(eq(products.id, product.id));

      const movementNote =
        boxedQty > 0 && looseQty > 0
          ? `POS sale ${receiptNumber} (${looseQty} loose, ${boxedQty} in cookie box)`
          : boxedQty > 0
            ? `POS cookie box sale ${receiptNumber}`
            : `POS sale ${receiptNumber}`;

      await tx.insert(inventoryMovements).values({
        productId: product.id,
        orderId: insertedOrder.id,
        actorId: actor.id,
        type: "sale",
        quantityDelta: -deductedQty,
        stockBefore,
        stockAfter,
        note: movementNote,
      });
    }

    const totalPiecesSold = Array.from(totalQtyByProductId.values()).reduce(
      (sum, qty) => sum + qty,
      0,
    );
    const totalBoxesSold = preparedBoxes.reduce((sum, b) => sum + b.quantity, 0);

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "orders",
      action: "checkout",
      entityId: insertedOrder.id,
      summary:
        totalBoxesSold > 0
          ? `Completed POS order ${receiptNumber} (${totalBoxesSold} ${totalBoxesSold === 1 ? "box" : "boxes"}, ${totalPiecesSold} pcs)`
          : `Completed POS order ${receiptNumber} (${totalPiecesSold} items)`,
      metadata: {
        receiptNumber,
        paymentMethod: input.paymentMethod,
        subtotalCents,
        discountCents: input.discountCents,
        totalCents,
        looseItemCount: preparedLooseLines.length,
        boxCount: totalBoxesSold,
        totalPiecesSold,
      },
      ipAddress,
    });

    const receipt = await loadReceiptByOrderId(tx, insertedOrder.id);
    return { receipt, idempotentReplay: false };
}
