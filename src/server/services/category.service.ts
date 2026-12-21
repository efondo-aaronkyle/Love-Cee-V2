import "server-only";
import { asc, eq, isNull, ne, sql } from "drizzle-orm";
import {
  slugifyCategoryName,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "@/features/inventory/schemas";
import type { CategoryOption } from "@/features/inventory/types";
import type { AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { categories, products } from "@/server/db/schema";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

const PROTECTED_CATEGORY_SLUG = "cookies";

export async function listCategories(options?: {
  includeInactive?: boolean;
}): Promise<CategoryOption[]> {
  const db = getDb();
  const includeInactive = options?.includeInactive ?? false;

  const [categoryRows, productCounts] = await Promise.all([
    db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        skuPrefix: categories.skuPrefix,
        sortOrder: categories.sortOrder,
        isActive: categories.isActive,
      })
      .from(categories)
      .where(includeInactive ? undefined : eq(categories.isActive, true))
      .orderBy(asc(categories.sortOrder), asc(categories.id)),
    db
      .select({
        categoryId: products.categoryId,
        count: sql<number>`count(*)`,
      })
      .from(products)
      .where(isNull(products.deletedAt))
      .groupBy(products.categoryId),
  ]);

  const countByCategoryId = new Map<number, number>(
    productCounts.map((row) => [row.categoryId, Number(row.count)]),
  );

  return categoryRows.map((row) => ({
    ...row,
    productCount: countByCategoryId.get(row.id) ?? 0,
  }));
}

export async function createCategory(
  input: CreateCategoryInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<CategoryOption> {
  const db = getDb();
  const slug = slugifyCategoryName(input.name);

  if (!slug) {
    throw new ValidationError("Enter a valid category name with letters or numbers");
  }

  const [nameMatch, slugMatch, prefixMatch, maxSortRow] = await Promise.all([
    db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.name, input.name))
      .limit(1),
    db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, slug))
      .limit(1),
    db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(eq(categories.skuPrefix, input.skuPrefix))
      .limit(1),
    db
      .select({ maxSort: sql<number>`coalesce(max(${categories.sortOrder}), 0)` })
      .from(categories),
  ]);

  if (nameMatch.length > 0 || slugMatch.length > 0) {
    throw new ConflictError(`Category "${input.name}" already exists`);
  }

  if (prefixMatch.length > 0) {
    throw new ConflictError(
      `SKU code "${input.skuPrefix}" is already used by ${prefixMatch[0].name}`,
    );
  }

  const nextSortOrder = Number(maxSortRow[0]?.maxSort ?? 0) + 1;

  const createdId = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(categories)
      .values({
        name: input.name,
        slug,
        skuPrefix: input.skuPrefix,
        sortOrder: nextSortOrder,
        isActive: true,
      })
      .$returningId();

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "inventory",
      action: "category.create",
      entityId: inserted.id,
      summary: `Added category ${input.name} (SKU code: ${input.skuPrefix})`,
      metadata: {
        name: input.name,
        slug,
        skuPrefix: input.skuPrefix,
      },
      ipAddress,
    });

    return inserted.id;
  });

  const all = await listCategories({ includeInactive: true });
  const created = all.find((c) => c.id === createdId);
  if (!created) {
    throw new NotFoundError("Created category could not be loaded");
  }
  return created;
}

export async function updateCategory(
  categoryId: number,
  input: UpdateCategoryInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<CategoryOption> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Category not found");
  }

  const isProtectedCookies = existing.slug === PROTECTED_CATEGORY_SLUG;

  const nextName = input.name ?? existing.name;
  const nextSkuPrefix = input.skuPrefix ?? existing.skuPrefix;
  const nextIsActive = input.isActive ?? existing.isActive;
  // Never change the protected `cookies` slug so Cookie Box Builder remains linked.
  const nextSlug = isProtectedCookies
    ? existing.slug
    : input.name
      ? slugifyCategoryName(input.name) || existing.slug
      : existing.slug;

  if (nextName !== existing.name) {
    const [nameConflict] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.name, nextName))
      .limit(1);
    if (nameConflict && nameConflict.id !== categoryId) {
      throw new ConflictError(`Category "${nextName}" already exists`);
    }
  }

  if (nextSlug !== existing.slug) {
    const [slugConflict] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, nextSlug))
      .limit(1);
    if (slugConflict && slugConflict.id !== categoryId) {
      throw new ConflictError(`Category "${nextName}" already exists`);
    }
  }

  if (nextSkuPrefix && nextSkuPrefix !== existing.skuPrefix) {
    const [prefixConflict] = await db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(eq(categories.skuPrefix, nextSkuPrefix))
      .limit(1);
    if (prefixConflict && prefixConflict.id !== categoryId) {
      throw new ConflictError(
        `SKU code "${nextSkuPrefix}" is already used by ${prefixConflict.name}`,
      );
    }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(categories)
      .set({
        name: nextName,
        slug: nextSlug,
        skuPrefix: nextSkuPrefix,
        isActive: nextIsActive,
      })
      .where(eq(categories.id, categoryId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "inventory",
      action: "category.update",
      entityId: categoryId,
      summary: `Updated category ${nextName}${nextSkuPrefix ? ` (${nextSkuPrefix})` : ""}`,
      metadata: {
        previousName: existing.name,
        name: nextName,
        skuPrefix: nextSkuPrefix,
        isActive: nextIsActive,
      },
      ipAddress,
    });
  });

  const all = await listCategories({ includeInactive: true });
  const updated = all.find((c) => c.id === categoryId);
  if (!updated) {
    throw new NotFoundError("Category not found");
  }
  return updated;
}

export async function deleteCategory(
  categoryId: number,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<void> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Category not found");
  }

  if (existing.slug === PROTECTED_CATEGORY_SLUG) {
    throw new ConflictError(
      "The Cookies category is required by the Cookie Box Builder and cannot be removed",
    );
  }

  const [linkedProducts] = await db
    .select({ count: sql<number>`count(*)` })
    .from(products)
    .where(eq(products.categoryId, categoryId));

  const totalProducts = Number(linkedProducts?.count ?? 0);
  if (totalProducts > 0) {
    throw new ConflictError(
      `"${existing.name}" still has ${totalProducts} ${totalProducts === 1 ? "product" : "products"}. Move them to another category first, or hide this category instead.`,
    );
  }

  // Ensure at least one active category remains if deleting the last active one
  const otherActive = await db
    .select({ id: categories.id })
    .from(categories)
    .where(ne(categories.id, categoryId))
    .limit(1);

  if (otherActive.length === 0) {
    throw new ConflictError("At least one category must remain in the menu");
  }

  await db.transaction(async (tx) => {
    await tx.delete(categories).where(eq(categories.id, categoryId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "inventory",
      action: "category.delete",
      entityId: categoryId,
      summary: `Removed empty category ${existing.name}`,
      metadata: {
        name: existing.name,
        skuPrefix: existing.skuPrefix,
      },
      ipAddress,
    });
  });
}
