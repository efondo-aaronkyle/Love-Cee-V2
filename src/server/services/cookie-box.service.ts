import "server-only";
import { and, asc, eq, isNull, like, or } from "drizzle-orm";
import type { CookieBoxListQuery } from "@/features/cookie-boxes/schemas";
import type {
  CookieBoxItem,
  CookieBoxListResponse,
} from "@/features/cookie-boxes/types";
import { getDb } from "@/server/db";
import { cookieBoxes, type CookieBox } from "@/server/db/schema";

function toCookieBoxItem(row: CookieBox): CookieBoxItem {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    capacity: row.capacity,
    pricingMode: row.pricingMode,
    fixedPriceCents: row.fixedPriceCents,
    discountCents: row.discountCents,
    maxPerFlavor: row.maxPerFlavor,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listCookieBoxes(
  query: CookieBoxListQuery,
): Promise<CookieBoxListResponse> {
  const db = getDb();
  const conditions = [];

  if (query.status === "active") {
    conditions.push(eq(cookieBoxes.isActive, true));
    conditions.push(isNull(cookieBoxes.deletedAt));
  } else if (query.status === "archived") {
    conditions.push(eq(cookieBoxes.isActive, false));
  }

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        like(cookieBoxes.name, pattern),
        like(cookieBoxes.description, pattern),
      ),
    );
  }

  const rows = await db
    .select()
    .from(cookieBoxes)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(
      asc(cookieBoxes.sortOrder),
      asc(cookieBoxes.capacity),
      asc(cookieBoxes.id),
    );

  return {
    items: rows.map(toCookieBoxItem),
  };
}
