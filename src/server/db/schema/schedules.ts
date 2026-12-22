import { sql } from "drizzle-orm";
import {
  check,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import { users } from "./auth";
import { orders } from "./orders";

export const deliveryPaymentMethodValues = ["cash", "gcash"] as const;
export type DeliveryPaymentMethod =
  (typeof deliveryPaymentMethodValues)[number];

export const scheduleEventTypeValues = [
  "delivery",
  "booth",
  "prep",
  "other",
] as const;
export type ScheduleEventType = (typeof scheduleEventTypeValues)[number];

export const scheduleStatusValues = [
  "upcoming",
  "completed",
  "cancelled",
] as const;
export type ScheduleStatus = (typeof scheduleStatusValues)[number];

export interface ScheduleOrderItemDraft {
  productId: number;
  productName: string;
  unitPriceCents: number;
  quantity: number;
}

export interface ScheduleOrderBoxFlavorDraft {
  productId: number;
  productName: string;
  quantity: number;
}

export interface ScheduleOrderBoxDraft {
  cookieBoxId: number;
  boxName: string;
  capacity: number;
  quantity: number;
  unitPriceCents: number;
  flavors: ScheduleOrderBoxFlavorDraft[];
}

export interface ScheduleOrderPayload {
  paymentMethod: DeliveryPaymentMethod;
  discountCents: number;
  estimatedTotalCents: number;
  items: ScheduleOrderItemDraft[];
  boxes: ScheduleOrderBoxDraft[];
}

export const schedules = mysqlTable(
  "schedules",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    title: varchar("title", { length: 160 }).notNull(),
    eventType: mysqlEnum("event_type", scheduleEventTypeValues)
      .default("delivery")
      .notNull(),
    status: mysqlEnum("status", scheduleStatusValues)
      .default("upcoming")
      .notNull(),
    // Stored as YYYY-MM-DD in SHOP_TIMEZONE so calendar dates never shift across timezones.
    scheduledDate: varchar("scheduled_date", { length: 10 }).notNull(),
    startTime: varchar("start_time", { length: 5 }),
    endTime: varchar("end_time", { length: 5 }),
    location: varchar("location", { length: 180 }),
    contactName: varchar("contact_name", { length: 120 }),
    notes: varchar("notes", { length: 500 }),
    remindBeforeHours: int("remind_before_hours", { unsigned: true })
      .default(24)
      .notNull(),
    // Optional delivery order draft; deducted and recorded as an Order when marked Completed.
    orderPayload: json("order_payload").$type<ScheduleOrderPayload | null>(),
    linkedOrderId: int("linked_order_id", { unsigned: true }).references(
      () => orders.id,
      { onDelete: "set null" },
    ),
    createdById: int("created_by_id", { unsigned: true }).references(
      () => users.id,
      { onDelete: "set null" },
    ),
    completedAt: timestamp("completed_at"),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_schedules_date_status").on(table.scheduledDate, table.status),
    index("idx_schedules_type_date").on(table.eventType, table.scheduledDate),
    index("idx_schedules_created_by").on(table.createdById),
    index("idx_schedules_linked_order_id").on(table.linkedOrderId),
    check(
      "chk_schedules_remind_hours_non_negative",
      sql`${table.remindBeforeHours} >= 0`,
    ),
  ],
);

export type Schedule = typeof schedules.$inferSelect;
export type NewSchedule = typeof schedules.$inferInsert;
