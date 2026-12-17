import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  int,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const categories = mysqlTable(
  "categories",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    name: varchar("name", { length: 80 }).notNull(),
    slug: varchar("slug", { length: 80 }).notNull(),
    sortOrder: int("sort_order", { unsigned: true }).default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_categories_name").on(table.name),
    uniqueIndex("uq_categories_slug").on(table.slug),
  ],
);

export const products = mysqlTable(
  "products",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    categoryId: int("category_id", { unsigned: true })
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    sku: varchar("sku", { length: 64 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    description: varchar("description", { length: 255 }),
    priceCents: int("price_cents", { unsigned: true }).notNull(),
    stockQuantity: int("stock_quantity", { unsigned: true })
      .default(0)
      .notNull(),
    lowStockThreshold: int("low_stock_threshold", { unsigned: true })
      .default(10)
      .notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_products_sku").on(table.sku),
    index("idx_products_category_id").on(table.categoryId),
    index("idx_products_active_stock").on(table.isActive, table.stockQuantity),
    index("idx_products_name").on(table.name),
    check("chk_products_price_non_negative", sql`${table.priceCents} >= 0`),
    check("chk_products_stock_non_negative", sql`${table.stockQuantity} >= 0`),
    check(
      "chk_products_threshold_non_negative",
      sql`${table.lowStockThreshold} >= 0`,
    ),
  ],
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
