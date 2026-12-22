import "server-only";
import { and, asc, eq, isNull, like, or } from "drizzle-orm";
import type { CreateOrderInput } from "@/features/pos/schemas";
import type { ReceiptOrder } from "@/features/pos/types";
import {
  classifyScheduleUrgency,
  isWithinReminderWindow,
} from "@/features/schedules/lib/format";
import type {
  CreateScheduleInput,
  ScheduleListQuery,
  ScheduleStatus,
  UpdateScheduleInput,
} from "@/features/schedules/schemas";
import type {
  ScheduleItem,
  ScheduleListResponse,
  UpcomingScheduleAlert,
} from "@/features/schedules/types";
import {
  formatUtcToShopBusinessDate,
  shiftBusinessDate,
} from "@/lib/date-range";
import { getServerEnv } from "@/lib/env";
import { PERMISSIONS, hasPermission } from "@/lib/permissions";
import type { AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import {
  orders,
  schedules,
  users,
  type ScheduleOrderPayload,
} from "@/server/db/schema";
import { ForbiddenError, NotFoundError } from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";
import { createOrderInTransaction } from "@/server/services/order.service";

function getShopTodayDate(): string {
  const { SHOP_TIMEZONE } = getServerEnv();
  return formatUtcToShopBusinessDate(new Date(), SHOP_TIMEZONE);
}

interface RawScheduleRow {
  id: number;
  title: string;
  eventType: "delivery" | "booth" | "prep" | "other";
  status: "upcoming" | "completed" | "cancelled";
  scheduledDate: string;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  contactName: string | null;
  notes: string | null;
  remindBeforeHours: number;
  orderPayload: ScheduleOrderPayload | null;
  linkedOrderId: number | null;
  linkedOrderReceiptNumber: string | null;
  linkedOrderTotalCents: number | null;
  createdByName: string | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function toScheduleItem(row: RawScheduleRow): ScheduleItem {
  return {
    id: row.id,
    title: row.title,
    eventType: row.eventType,
    status: row.status,
    scheduledDate: row.scheduledDate,
    startTime: row.startTime,
    endTime: row.endTime,
    location: row.location,
    contactName: row.contactName,
    notes: row.notes,
    remindBeforeHours: row.remindBeforeHours,
    orderPayload: row.orderPayload ?? null,
    linkedOrderId: row.linkedOrderId ?? null,
    linkedOrderReceiptNumber: row.linkedOrderReceiptNumber ?? null,
    linkedOrderTotalCents: row.linkedOrderTotalCents ?? null,
    createdByName: row.createdByName,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function hasDeliverableOrderItems(
  payload: ScheduleOrderPayload | null | undefined,
): payload is ScheduleOrderPayload {
  return Boolean(
    payload && (payload.items.length > 0 || payload.boxes.length > 0),
  );
}

function normalizeDeliveryPayload(
  eventType: ScheduleItem["eventType"],
  payload: ScheduleOrderPayload | null | undefined,
): ScheduleOrderPayload | null {
  if (eventType !== "delivery") return null;
  if (!hasDeliverableOrderItems(payload)) return null;
  return payload;
}

export async function listSchedules(
  query: ScheduleListQuery,
): Promise<ScheduleListResponse> {
  const db = getDb();
  const todayDate = getShopTodayDate();
  const next7EndDate = shiftBusinessDate(todayDate, 7);

  const conditions = [isNull(schedules.deletedAt)];

  if (query.eventType !== "all") {
    conditions.push(eq(schedules.eventType, query.eventType));
  }

  if (query.status !== "all") {
    conditions.push(eq(schedules.status, query.status));
  }

  if (query.date) {
    conditions.push(eq(schedules.scheduledDate, query.date));
  }

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        like(schedules.title, pattern),
        like(schedules.location, pattern),
        like(schedules.contactName, pattern),
        like(schedules.notes, pattern),
      )!,
    );
  }

  const [filteredRows, upcomingRows] = await Promise.all([
    db
      .select({
        id: schedules.id,
        title: schedules.title,
        eventType: schedules.eventType,
        status: schedules.status,
        scheduledDate: schedules.scheduledDate,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        location: schedules.location,
        contactName: schedules.contactName,
        notes: schedules.notes,
        remindBeforeHours: schedules.remindBeforeHours,
        orderPayload: schedules.orderPayload,
        linkedOrderId: schedules.linkedOrderId,
        linkedOrderReceiptNumber: orders.receiptNumber,
        linkedOrderTotalCents: orders.totalCents,
        createdByName: users.fullName,
        completedAt: schedules.completedAt,
        createdAt: schedules.createdAt,
        updatedAt: schedules.updatedAt,
      })
      .from(schedules)
      .leftJoin(users, eq(schedules.createdById, users.id))
      .leftJoin(orders, eq(schedules.linkedOrderId, orders.id))
      .where(and(...conditions))
      .orderBy(
        asc(schedules.scheduledDate),
        asc(schedules.startTime),
        asc(schedules.id),
      ),
    db
      .select({
        scheduledDate: schedules.scheduledDate,
        eventType: schedules.eventType,
      })
      .from(schedules)
      .where(
        and(isNull(schedules.deletedAt), eq(schedules.status, "upcoming")),
      ),
  ]);

  let todayCount = 0;
  let next7DaysCount = 0;
  let deliveriesCount = 0;
  let boothsCount = 0;
  const scheduledDateSet = new Set<string>();

  for (const row of upcomingRows) {
    scheduledDateSet.add(row.scheduledDate);
    if (row.scheduledDate === todayDate) {
      todayCount += 1;
    }
    if (row.scheduledDate >= todayDate && row.scheduledDate <= next7EndDate) {
      next7DaysCount += 1;
    }
    if (row.eventType === "delivery") {
      deliveriesCount += 1;
    }
    if (row.eventType === "booth") {
      boothsCount += 1;
    }
  }

  return {
    items: filteredRows.map(toScheduleItem),
    summary: {
      todayDate,
      todayCount,
      next7DaysCount,
      deliveriesCount,
      boothsCount,
      scheduledDates: Array.from(scheduledDateSet).sort(),
    },
  };
}

export async function getUpcomingScheduleAlerts(): Promise<
  UpcomingScheduleAlert[]
> {
  const db = getDb();
  const todayDate = getShopTodayDate();

  const rows = await db
    .select({
      id: schedules.id,
      title: schedules.title,
      eventType: schedules.eventType,
      scheduledDate: schedules.scheduledDate,
      startTime: schedules.startTime,
      endTime: schedules.endTime,
      location: schedules.location,
      contactName: schedules.contactName,
      remindBeforeHours: schedules.remindBeforeHours,
    })
    .from(schedules)
    .where(and(isNull(schedules.deletedAt), eq(schedules.status, "upcoming")))
    .orderBy(
      asc(schedules.scheduledDate),
      asc(schedules.startTime),
      asc(schedules.id),
    );

  const alerts: UpcomingScheduleAlert[] = [];

  for (const row of rows) {
    if (
      !isWithinReminderWindow(
        row.scheduledDate,
        todayDate,
        row.remindBeforeHours,
      )
    ) {
      continue;
    }

    const { urgency, label } = classifyScheduleUrgency(
      row.scheduledDate,
      todayDate,
    );

    alerts.push({
      id: row.id,
      title: row.title,
      eventType: row.eventType,
      scheduledDate: row.scheduledDate,
      startTime: row.startTime,
      endTime: row.endTime,
      location: row.location,
      contactName: row.contactName,
      urgency,
      urgencyLabel: label,
    });
  }

  return alerts;
}

async function fetchScheduleById(id: number): Promise<ScheduleItem> {
  const db = getDb();
  const [row] = await db
    .select({
      id: schedules.id,
      title: schedules.title,
      eventType: schedules.eventType,
      status: schedules.status,
      scheduledDate: schedules.scheduledDate,
      startTime: schedules.startTime,
      endTime: schedules.endTime,
      location: schedules.location,
      contactName: schedules.contactName,
      notes: schedules.notes,
      remindBeforeHours: schedules.remindBeforeHours,
      orderPayload: schedules.orderPayload,
      linkedOrderId: schedules.linkedOrderId,
      linkedOrderReceiptNumber: orders.receiptNumber,
      linkedOrderTotalCents: orders.totalCents,
      createdByName: users.fullName,
      completedAt: schedules.completedAt,
      createdAt: schedules.createdAt,
      updatedAt: schedules.updatedAt,
    })
    .from(schedules)
    .leftJoin(users, eq(schedules.createdById, users.id))
    .leftJoin(orders, eq(schedules.linkedOrderId, orders.id))
    .where(and(eq(schedules.id, id), isNull(schedules.deletedAt)))
    .limit(1);

  if (!row) {
    throw new NotFoundError("Schedule not found");
  }

  return toScheduleItem(row);
}

export async function createSchedule(
  input: CreateScheduleInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ScheduleItem> {
  const db = getDb();
  const orderPayload = normalizeDeliveryPayload(
    input.eventType,
    input.orderPayload,
  );

  const createdId = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(schedules)
      .values({
        title: input.title,
        eventType: input.eventType,
        status: input.status,
        scheduledDate: input.scheduledDate,
        startTime: input.startTime,
        endTime: input.endTime,
        location: input.location,
        contactName: input.contactName,
        notes: input.notes,
        remindBeforeHours: input.remindBeforeHours,
        orderPayload,
        createdById: actor.id,
        completedAt: input.status === "completed" ? new Date() : null,
      })
      .$returningId();

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "schedules",
      action: "create",
      entityId: inserted.id,
      summary: `Scheduled ${input.title} on ${input.scheduledDate}`,
      metadata: {
        title: input.title,
        eventType: input.eventType,
        scheduledDate: input.scheduledDate,
        startTime: input.startTime,
        location: input.location,
        hasDeliveryOrder: Boolean(orderPayload),
      },
      ipAddress,
    });

    return inserted.id;
  });

  return fetchScheduleById(createdId);
}

export async function updateSchedule(
  scheduleId: number,
  input: UpdateScheduleInput,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<ScheduleItem> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(schedules)
    .where(and(eq(schedules.id, scheduleId), isNull(schedules.deletedAt)))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Schedule not found");
  }

  // Once a delivery order has already been billed & deducted, keep its order payload immutable.
  const nextOrderPayload =
    existing.linkedOrderId !== null
      ? existing.orderPayload
      : normalizeDeliveryPayload(input.eventType, input.orderPayload);

  await db.transaction(async (tx) => {
    await tx
      .update(schedules)
      .set({
        title: input.title,
        eventType: input.eventType,
        status: input.status,
        scheduledDate: input.scheduledDate,
        startTime: input.startTime,
        endTime: input.endTime,
        location: input.location,
        contactName: input.contactName,
        notes: input.notes,
        remindBeforeHours: input.remindBeforeHours,
        orderPayload: nextOrderPayload,
        completedAt:
          input.status === "completed"
            ? (existing.completedAt ?? new Date())
            : null,
      })
      .where(eq(schedules.id, scheduleId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "schedules",
      action: "update",
      entityId: scheduleId,
      summary: `Updated schedule ${input.title} (${input.scheduledDate})`,
      metadata: {
        title: input.title,
        eventType: input.eventType,
        scheduledDate: input.scheduledDate,
        status: input.status,
        hasDeliveryOrder: Boolean(nextOrderPayload),
      },
      ipAddress,
    });
  });

  return fetchScheduleById(scheduleId);
}

export interface UpdateScheduleStatusResult {
  schedule: ScheduleItem;
  createdOrderReceipt: ReceiptOrder | null;
}

export async function updateScheduleStatus(
  scheduleId: number,
  status: ScheduleStatus,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<UpdateScheduleStatusResult> {
  const db = getDb();

  let createdOrderReceipt: ReceiptOrder | null = null;

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(schedules)
      .where(and(eq(schedules.id, scheduleId), isNull(schedules.deletedAt)))
      .for("update")
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Schedule not found");
    }

    let linkedOrderId = existing.linkedOrderId;

    // When marking a Delivery schedule with attached items as Completed for the first time,
    // atomically create the finalized order and deduct product/cookie-box stock.
    if (
      status === "completed" &&
      existing.eventType === "delivery" &&
      linkedOrderId === null &&
      hasDeliverableOrderItems(existing.orderPayload)
    ) {
      if (!hasPermission(actor.permissions, PERMISSIONS.ORDERS_CREATE)) {
        throw new ForbiddenError(
          "You need POS Sales permission (orders.create) to record a delivery sale.",
        );
      }

      const payload = existing.orderPayload;
      const deliveryNoteParts = [
        `Delivery: ${existing.title}`,
        existing.location ? existing.location : null,
      ].filter(Boolean);

      const orderInput: CreateOrderInput = {
        idempotencyKey: `schedule-delivery-${existing.id}`,
        paymentMethod: payload.paymentMethod,
        discountCents: payload.discountCents,
        tenderedCents: payload.estimatedTotalCents,
        customerName: existing.contactName,
        notes: deliveryNoteParts.join(" · ").slice(0, 255) || null,
        items: payload.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        boxes: payload.boxes.map((box) => ({
          cookieBoxId: box.cookieBoxId,
          quantity: box.quantity,
          flavors: box.flavors.map((f) => ({
            productId: f.productId,
            quantity: f.quantity,
          })),
        })),
      };

      const checkout = await createOrderInTransaction(
        tx,
        orderInput,
        actor,
        ipAddress,
        { exactTender: true },
      );

      linkedOrderId = checkout.receipt.id;
      createdOrderReceipt = checkout.receipt;
    }

    await tx
      .update(schedules)
      .set({
        status,
        linkedOrderId,
        completedAt: status === "completed" ? new Date() : null,
      })
      .where(eq(schedules.id, scheduleId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "schedules",
      action: status === "completed" ? "complete" : "update",
      entityId: scheduleId,
      summary:
        status === "completed"
          ? createdOrderReceipt
            ? `Delivered "${existing.title}" and recorded sale ${createdOrderReceipt.receiptNumber}`
            : `Marked schedule "${existing.title}" as completed`
          : `Changed schedule "${existing.title}" status to ${status}`,
      metadata: {
        title: existing.title,
        scheduledDate: existing.scheduledDate,
        previousStatus: existing.status,
        status,
        linkedOrderId,
        receiptNumber: createdOrderReceipt?.receiptNumber ?? null,
      },
      ipAddress,
    });
  });

  const schedule = await fetchScheduleById(scheduleId);
  return { schedule, createdOrderReceipt };
}

export async function deleteSchedule(
  scheduleId: number,
  actor: AuthActor,
  ipAddress: string | null,
): Promise<void> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(schedules)
    .where(and(eq(schedules.id, scheduleId), isNull(schedules.deletedAt)))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Schedule not found");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schedules)
      .set({ deletedAt: new Date() })
      .where(eq(schedules.id, scheduleId));

    await recordAuditLog(tx, {
      userId: actor.id,
      module: "schedules",
      action: "delete",
      entityId: scheduleId,
      summary: `Removed schedule "${existing.title}" (${existing.scheduledDate})`,
      metadata: {
        title: existing.title,
        eventType: existing.eventType,
        scheduledDate: existing.scheduledDate,
      },
      ipAddress,
    });
  });
}
