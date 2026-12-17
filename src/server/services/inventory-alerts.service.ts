import "server-only";
import { and, asc, eq, isNull, lte } from "drizzle-orm";
import { getDb } from "@/server/db";
import { categories, products } from "@/server/db/schema";

export interface LowStockItem {
  id: number;
  sku: string;
  name: string;
  categoryName: string;
  stockQuantity: number;
  lowStockThreshold: number;
  status: "out_of_stock" | "low_stock";
}

export interface LowStockSummary {
  totalAlerts: number;
  outOfStockCount: number;
  lowStockCount: number;
  items: LowStockItem[];
}

export async function getLowStockSummary(): Promise<LowStockSummary> {
  const db = getDb();

  const rows = await db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      categoryName: categories.name,
      stockQuantity: products.stockQuantity,
      lowStockThreshold: products.lowStockThreshold,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        eq(products.isActive, true),
        isNull(products.deletedAt),
        lte(products.stockQuantity, products.lowStockThreshold),
      ),
    )
    .orderBy(asc(products.stockQuantity), asc(products.name));

  let outOfStockCount = 0;
  let lowStockCount = 0;

  const items: LowStockItem[] = rows.map((row) => {
    const isOut = row.stockQuantity === 0;
    if (isOut) {
      outOfStockCount += 1;
    } else {
      lowStockCount += 1;
    }

    return {
      ...row,
      status: isOut ? "out_of_stock" : "low_stock",
    };
  });

  return {
    totalAlerts: items.length,
    outOfStockCount,
    lowStockCount,
    items,
  };
}
