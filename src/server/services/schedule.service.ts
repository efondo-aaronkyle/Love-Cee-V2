import "server-only";
import { and, asc, eq, isNull, like, or } from "drizzle-orm";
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
import type { AuthActor } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { schedules, users } from "@/server/db/schema";
import { NotFoundError } from "@/server/errors/app-error";
import { recordAuditLog } from "@/server/services/audit.service";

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
    createdByName: row.createdByName,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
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
        createdByName: users.fullName,
        completedAt: schedules.completedAt,
        createdAt: schedules.createdAt,
        updatedAt: schedules.updatedAt,
      })
      .from(schedules)
      .leftJoin(users, eq(schedules.createdById, users.id))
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
      createdByName: users.fullName,
      completedAt: schedules.completedAt,
      createdAt: schedules.createdAt,
      updatedAt: schedules.updatedAt,
    })
    .from(schedules)
    .leftJoin(users, eq(schedules.createdById, users.id))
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
      },
      ipAddress,
    });
  });

  return fetchScheduleById(scheduleId);
}

export async function updateScheduleStatus(
  scheduleId: number,
  status: ScheduleStatus,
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

  await db.transaction(async (tx) => {
    await tx
      .update(schedules)
      .set({
        status,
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
          ? `Marked schedule "${existing.title}" as completed`
          : `Changed schedule "${existing.title}" status to ${status}`,
      metadata: {
        title: existing.title,
        scheduledDate: existing.scheduledDate,
        previousStatus: existing.status,
        status,
      },
      ipAddress,
    });
  });

  return fetchScheduleById(scheduleId);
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
