import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const cookieBoxPricingModeValues = [
  "fixed",
  "sum_minus_discount",
] as const;
export type CookieBoxPricingMode = (typeof cookieBoxPricingModeValues)[number];

export const categories = mysqlTable(
  "categories",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    name: varchar("name", { length: 80 }).notNull(),
    slug: varchar("slug", { length: 80 }).notNull(),
    skuPrefix: varchar("sku_prefix", { length: 8 }),
    sortOrder: int("sort_order", { unsigned: true }).default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_categories_name").on(table.name),
    uniqueIndex("uq_categories_slug").on(table.slug),
    uniqueIndex("uq_categories_sku_prefix").on(table.skuPrefix),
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

export const cookieBoxes = mysqlTable(
  "cookie_boxes",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    description: varchar("description", { length: 255 }),
    capacity: int("capacity", { unsigned: true }).notNull(),
    pricingMode: mysqlEnum("pricing_mode", cookieBoxPricingModeValues)
      .default("sum_minus_discount")
      .notNull(),
    fixedPriceCents: int("fixed_price_cents", { unsigned: true })
      .default(0)
      .notNull(),
    discountCents: int("discount_cents", { unsigned: true })
      .default(0)
      .notNull(),
    // Null means unlimited per flavor; e.g., 2 means at most 2 cookies of any single flavor.
    maxPerFlavor: int("max_per_flavor", { unsigned: true }),
    sortOrder: int("sort_order", { unsigned: true }).default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_cookie_boxes_active_sort").on(table.isActive, table.sortOrder),
    check("chk_cookie_boxes_capacity_min", sql`${table.capacity} >= 2`),
    check(
      "chk_cookie_boxes_fixed_price_non_negative",
      sql`${table.fixedPriceCents} >= 0`,
    ),
    check(
      "chk_cookie_boxes_discount_non_negative",
      sql`${table.discountCents} >= 0`,
    ),
  ],
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type CookieBox = typeof cookieBoxes.$inferSelect;
export type NewCookieBox = typeof cookieBoxes.$inferInsert;
