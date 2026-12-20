import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth";
import {
  cookieBoxes,
  cookieBoxPricingModeValues,
  products,
} from "./catalog";

export const orderStatusValues = ["completed", "voided"] as const;
export type OrderStatus = (typeof orderStatusValues)[number];

export const paymentMethodValues = ["cash", "gcash", "card"] as const;
export type PaymentMethod = (typeof paymentMethodValues)[number];

export const inventoryMovementTypeValues = [
  "initial",
  "sale",
  "restock",
  "adjustment",
  "void_restore",
] as const;
export type InventoryMovementType =
  (typeof inventoryMovementTypeValues)[number];

export const orders = mysqlTable(
  "orders",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    receiptNumber: varchar("receipt_number", { length: 32 }).notNull(),
    idempotencyKey: varchar("idempotency_key", { length: 64 }).notNull(),
    cashierId: int("cashier_id", { unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: mysqlEnum("status", orderStatusValues)
      .default("completed")
      .notNull(),
    paymentMethod: mysqlEnum("payment_method", paymentMethodValues)
      .default("cash")
      .notNull(),
    subtotalCents: int("subtotal_cents", { unsigned: true }).notNull(),
    discountCents: int("discount_cents", { unsigned: true })
      .default(0)
      .notNull(),
    totalCents: int("total_cents", { unsigned: true }).notNull(),
    tenderedCents: int("tendered_cents", { unsigned: true }).notNull(),
    changeCents: int("change_cents", { unsigned: true }).default(0).notNull(),
    customerName: varchar("customer_name", { length: 120 }),
    notes: varchar("notes", { length: 255 }),
    voidedById: int("voided_by_id", { unsigned: true }).references(
      () => users.id,
      { onDelete: "restrict" },
    ),
    voidReason: varchar("void_reason", { length: 255 }),
    voidedAt: timestamp("voided_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_orders_receipt_number").on(table.receiptNumber),
    uniqueIndex("uq_orders_idempotency_key").on(table.idempotencyKey),
    index("idx_orders_created_at").on(table.createdAt),
    index("idx_orders_status_created_at").on(table.status, table.createdAt),
    index("idx_orders_cashier_id").on(table.cashierId),
    check("chk_orders_subtotal_non_negative", sql`${table.subtotalCents} >= 0`),
    check("chk_orders_discount_non_negative", sql`${table.discountCents} >= 0`),
    check("chk_orders_total_non_negative", sql`${table.totalCents} >= 0`),
    check("chk_orders_tendered_non_negative", sql`${table.tenderedCents} >= 0`),
    check("chk_orders_change_non_negative", sql`${table.changeCents} >= 0`),
  ],
);

export const orderBoxes = mysqlTable(
  "order_boxes",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    orderId: int("order_id", { unsigned: true })
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    cookieBoxId: int("cookie_box_id", { unsigned: true }).references(
      () => cookieBoxes.id,
      { onDelete: "set null" },
    ),
    // Snapshotted at purchase time so preset edits never alter past receipts.
    boxName: varchar("box_name", { length: 120 }).notNull(),
    capacity: int("capacity", { unsigned: true }).notNull(),
    pricingMode: mysqlEnum("pricing_mode", cookieBoxPricingModeValues).notNull(),
    quantity: int("quantity", { unsigned: true }).notNull(),
    unitPriceCents: int("unit_price_cents", { unsigned: true }).notNull(),
    lineTotalCents: int("line_total_cents", { unsigned: true }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_order_boxes_order_id").on(table.orderId),
    index("idx_order_boxes_cookie_box_id").on(table.cookieBoxId),
    check("chk_order_boxes_capacity_min", sql`${table.capacity} >= 2`),
    check("chk_order_boxes_quantity_positive", sql`${table.quantity} > 0`),
    check(
      "chk_order_boxes_unit_price_non_negative",
      sql`${table.unitPriceCents} >= 0`,
    ),
    check(
      "chk_order_boxes_line_total_non_negative",
      sql`${table.lineTotalCents} >= 0`,
    ),
  ],
);

export const orderItems = mysqlTable(
  "order_items",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    orderId: int("order_id", { unsigned: true })
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    orderBoxId: int("order_box_id", { unsigned: true }).references(
      () => orderBoxes.id,
      { onDelete: "restrict" },
    ),
    productId: int("product_id", { unsigned: true })
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    // Snapshotted at purchase time so future catalog edits never mutate historical receipts.
    productSku: varchar("product_sku", { length: 64 }).notNull(),
    productName: varchar("product_name", { length: 160 }).notNull(),
    unitPriceCents: int("unit_price_cents", { unsigned: true }).notNull(),
    quantity: int("quantity", { unsigned: true }).notNull(),
    lineTotalCents: int("line_total_cents", { unsigned: true }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_order_items_order_id").on(table.orderId),
    index("idx_order_items_order_box_id").on(table.orderBoxId),
    index("idx_order_items_product_id").on(table.productId),
    check("chk_order_items_unit_price_non_negative", sql`${table.unitPriceCents} >= 0`),
    check("chk_order_items_quantity_positive", sql`${table.quantity} > 0`),
    check("chk_order_items_line_total_non_negative", sql`${table.lineTotalCents} >= 0`),
  ],
);

export const inventoryMovements = mysqlTable(
  "inventory_movements",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    productId: int("product_id", { unsigned: true })
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    orderId: int("order_id", { unsigned: true }).references(() => orders.id, {
      onDelete: "restrict",
    }),
    actorId: int("actor_id", { unsigned: true }).references(() => users.id, {
      onDelete: "set null",
    }),
    type: mysqlEnum("type", inventoryMovementTypeValues).notNull(),
    quantityDelta: int("quantity_delta").notNull(),
    stockBefore: int("stock_before", { unsigned: true }).notNull(),
    stockAfter: int("stock_after", { unsigned: true }).notNull(),
    note: varchar("note", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_inventory_movements_product_created").on(
      table.productId,
      table.createdAt,
    ),
    index("idx_inventory_movements_order_id").on(table.orderId),
    index("idx_inventory_movements_actor_id").on(table.actorId),
    check(
      "chk_inventory_movements_stock_after_non_negative",
      sql`${table.stockAfter} >= 0`,
    ),
  ],
);

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
export type OrderBox = typeof orderBoxes.$inferSelect;
export type NewOrderBox = typeof orderBoxes.$inferInsert;
export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;
export type InventoryMovement = typeof inventoryMovements.$inferSelect;
export type NewInventoryMovement = typeof inventoryMovements.$inferInsert;
