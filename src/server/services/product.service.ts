import "server-only";
import { and, asc, desc, eq, gt, isNull, like, lte, ne, or } from "drizzle-orm";
import {
  classifyStockStatus,
  type AdjustStockInput,
  type CreateProductInput,
  type ProductListQuery,
  type UpdateProductInput,
} from "@/features/inventory/schemas";
import type {
  CategoryOption,
  InventoryMovementItem,
  InventorySummaryMetrics,
  ProductItem,
  ProductListResponse,
} from "@/features/inventory/types";
import type { AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import {
  categories,
  inventoryMovements,
  products,
  users,
} from "@/server/db/schema";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

export async function listCategories(): Promise<CategoryOption[]> {
  const db = getDb();
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      sortOrder: categories.sortOrder,
    })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function listProducts(
  query: ProductListQuery,
): Promise<ProductListResponse> {
  const db = getDb();
  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(like(products.name, pattern), like(products.sku, pattern)),
    );
  }

  if (query.categoryId) {
    conditions.push(eq(products.categoryId, query.categoryId));
  }

  switch (query.status) {
    case "active":
      conditions.push(eq(products.isActive, true), isNull(products.deletedAt));
      break;
    case "low_stock":
      conditions.push(
        eq(products.isActive, true),
        isNull(products.deletedAt),
        gt(products.stockQuantity, 0),
        lte(products.stockQuantity, products.lowStockThreshold),
      );
      break;
    case "out_of_stock":
      conditions.push(
        eq(products.isActive, true),
        isNull(products.deletedAt),
        eq(products.stockQuantity, 0),
      );
      break;
    case "archived":
      conditions.push(eq(products.isActive, false));
      break;
    case "all":
      break;
  }

  const [rows, activeRows] = await Promise.all([
    db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        description: products.description,
        categoryId: products.categoryId,
        categoryName: categories.name,
        priceCents: products.priceCents,
        stockQuantity: products.stockQuantity,
        lowStockThreshold: products.lowStockThreshold,
        isActive: products.isActive,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(categories.sortOrder), asc(products.name)),
    db
      .select({
        priceCents: products.priceCents,
        stockQuantity: products.stockQuantity,
        lowStockThreshold: products.lowStockThreshold,
      })
      .from(products)
      .where(and(eq(products.isActive, true), isNull(products.deletedAt))),
  ]);

  const items: ProductItem[] = rows.map((row) => ({
    ...row,
    status: classifyStockStatus(
      row.stockQuantity,
      row.lowStockThreshold,
      row.isActive,
    ),
    updatedAt: row.updatedAt.toISOString(),
  }));

  const summary: InventorySummaryMetrics = {
    activeSkuCount: activeRows.length,
    lowStockCount: 0,
    outOfStockCount: 0,
    totalUnitsInStock: 0,
    totalValuationCents: 0,
  };

  for (const row of activeRows) {
    summary.totalUnitsInStock += row.stockQuantity;
    summary.totalValuationCents += row.priceCents * row.stockQuantity;
    if (row.stockQuantity === 0) {
      summary.outOfStockCount += 1;
    } else if (row.stockQuantity <= row.lowStockThreshold) {
      summary.lowStockCount += 1;
    }
  }

  return { items, summary };
}

export async function getProductDetail(id: number): Promise<{
  product: ProductItem;
  recentMovements: InventoryMovementItem[];
}> {
  const db = getDb();

  const [row] = await db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      description: products.description,
      categoryId: products.categoryId,
      categoryName: categories.name,
      priceCents: products.priceCents,
      stockQuantity: products.stockQuantity,
      lowStockThreshold: products.lowStockThreshold,
      isActive: products.isActive,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.id, id))
    .limit(1);

  if (!row) {
    throw new NotFoundError("Product not found");
  }

  const movementRows = await db
    .select({
      id: inventoryMovements.id,
      type: inventoryMovements.type,
      quantityDelta: inventoryMovements.quantityDelta,
      stockBefore: inventoryMovements.stockBefore,
      stockAfter: inventoryMovements.stockAfter,
      note: inventoryMovements.note,
      actorName: users.fullName,
      createdAt: inventoryMovements.createdAt,
    })
    .from(inventoryMovements)
    .leftJoin(users, eq(inventoryMovements.actorId, users.id))
    .where(eq(inventoryMovements.productId, id))
    .orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.id))
    .limit(10);

  return {
    product: {
      ...row,
      status: classifyStockStatus(
        row.stockQuantity,
        row.lowStockThreshold,
        row.isActive,
      ),
      updatedAt: row.updatedAt.toISOString(),
    },
    recentMovements: movementRows.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function createProduct(
  input: CreateProductInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ProductItem> {
  const db = getDb();

  const createdId = await db.transaction(async (tx) => {
    const [category] = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(eq(categories.id, input.categoryId), eq(categories.isActive, true)),
      )
      .limit(1);

    if (!category) {
      throw new ValidationError("Selected category does not exist", {
        categoryId: ["Select an active category"],
      });
    }

    const [duplicateSku] = await tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.sku, input.sku))
      .limit(1);

    if (duplicateSku) {
      throw new ConflictError(`SKU "${input.sku}" is already in use`);
    }

    const [inserted] = await tx
      .insert(products)
      .values({
        sku: input.sku,
        name: input.name,
        description: input.description,
        categoryId: input.categoryId,
        priceCents: input.priceCents,
        stockQuantity: input.stockQuantity,
        lowStockThreshold: input.lowStockThreshold,
        isActive: true,
      })
      .$returningId();

    if (input.stockQuantity > 0) {
      await tx.insert(inventoryMovements).values({
        productId: inserted.id,
        actorId: actor.id,
        type: "initial",
        quantityDelta: input.stockQuantity,
        stockBefore: 0,
        stockAfter: input.stockQuantity,
        note: "Initial stock on product creation",
      });
    }

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "products",
      action: "create",
      entityId: inserted.id,
      summary: `Created product ${input.name} (${input.sku})`,
      metadata: {
        sku: input.sku,
        priceCents: input.priceCents,
        stockQuantity: input.stockQuantity,
        lowStockThreshold: input.lowStockThreshold,
      },
      ipAddress,
    });

    return inserted.id;
  });

  const { product } = await getProductDetail(createdId);
  return product;
}

export async function updateProduct(
  id: number,
  input: UpdateProductInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ProductItem> {
  const db = getDb();

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Product not found");
    }

    const [category] = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(eq(categories.id, input.categoryId), eq(categories.isActive, true)),
      )
      .limit(1);

    if (!category) {
      throw new ValidationError("Selected category does not exist", {
        categoryId: ["Select an active category"],
      });
    }

    const [duplicateSku] = await tx
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.sku, input.sku), ne(products.id, id)))
      .limit(1);

    if (duplicateSku) {
      throw new ConflictError(`SKU "${input.sku}" is already used by another product`);
    }

    const nextActive = input.isActive ?? existing.isActive;
    const nextDeletedAt = nextActive ? null : existing.deletedAt ?? new Date();

    await tx
      .update(products)
      .set({
        sku: input.sku,
        name: input.name,
        description: input.description,
        categoryId: input.categoryId,
        priceCents: input.priceCents,
        lowStockThreshold: input.lowStockThreshold,
        isActive: nextActive,
        deletedAt: nextDeletedAt,
      })
      .where(eq(products.id, id));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "products",
      action: "update",
      entityId: id,
      summary: `Updated product ${input.name} (${input.sku})`,
      metadata: {
        before: {
          sku: existing.sku,
          name: existing.name,
          priceCents: existing.priceCents,
          lowStockThreshold: existing.lowStockThreshold,
          isActive: existing.isActive,
        },
        after: {
          sku: input.sku,
          name: input.name,
          priceCents: input.priceCents,
          lowStockThreshold: input.lowStockThreshold,
          isActive: nextActive,
        },
      },
      ipAddress,
    });
  });

  const { product } = await getProductDetail(id);
  return product;
}

export async function archiveProduct(
  id: number,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ProductItem> {
  const db = getDb();

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Product not found");
    }

    if (!existing.isActive) {
      return;
    }

    await tx
      .update(products)
      .set({
        isActive: false,
        deletedAt: new Date(),
      })
      .where(eq(products.id, id));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "products",
      action: "archive",
      entityId: id,
      summary: `Archived product ${existing.name} (${existing.sku})`,
      metadata: {
        sku: existing.sku,
        stockAtArchive: existing.stockQuantity,
      },
      ipAddress,
    });
  });

  const { product } = await getProductDetail(id);
  return product;
}

export async function adjustProductStock(
  id: number,
  input: AdjustStockInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ProductItem> {
  const db = getDb();

  await db.transaction(async (tx) => {
    // Row-level lock prevents lost updates during concurrent POS checkouts or restocks.
    const [lockedProduct] = await tx
      .select()
      .from(products)
      .where(eq(products.id, id))
      .for("update")
      .limit(1);

    if (!lockedProduct) {
      throw new NotFoundError("Product not found");
    }

    const stockBefore = lockedProduct.stockQuantity;
    let stockAfter = stockBefore;

    if (input.mode === "restock") {
      stockAfter = stockBefore + input.quantity;
    } else if (input.mode === "deduct") {
      stockAfter = stockBefore - input.quantity;
    } else {
      stockAfter = input.quantity;
    }

    if (stockAfter < 0) {
      throw new ValidationError(
        `Cannot deduct ${input.quantity} units; only ${stockBefore} in stock`,
        {
          quantity: [`Maximum deductible stock is ${stockBefore}`],
        },
      );
    }

    const quantityDelta = stockAfter - stockBefore;
    if (quantityDelta === 0) {
      throw new ValidationError("Stock quantity did not change", {
        quantity: ["Enter a value different from current stock"],
      });
    }

    const movementType = input.mode === "restock" ? "restock" : "adjustment";

    await tx
      .update(products)
      .set({ stockQuantity: stockAfter })
      .where(eq(products.id, id));

    await tx.insert(inventoryMovements).values({
      productId: id,
      actorId: actor.id,
      type: movementType,
      quantityDelta,
      stockBefore,
      stockAfter,
      note: input.note,
    });

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "inventory",
      action: "stock_adjust",
      entityId: id,
      summary: `${input.mode === "restock" ? "Restocked" : "Adjusted"} ${lockedProduct.name}: ${stockBefore} -> ${stockAfter}`,
      metadata: {
        sku: lockedProduct.sku,
        mode: input.mode,
        quantityDelta,
        stockBefore,
        stockAfter,
        note: input.note,
      },
      ipAddress,
    });
  });

  const { product } = await getProductDetail(id);
  return product;
}
