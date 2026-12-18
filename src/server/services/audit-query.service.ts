import "server-only";
import { and, desc, eq, gte, inArray, like, lt, or, sql } from "drizzle-orm";
import type { AuditLogQuery } from "@/features/audit-logs/schemas";
import type {
  AuditLogItem,
  AuditLogListResponse,
} from "@/features/audit-logs/types";
import {
  businessDateStartToUtc,
  getTodayBusinessDate,
  resolveBusinessDateBounds,
} from "@/lib/date-range";
import { sanitizeAuditMetadata } from "@/lib/audit-sanitize";
import { getServerEnv } from "@/lib/env";
import { getDb } from "@/server/db";
import { auditLogs, users } from "@/server/db/schema";

export async function listAuditLogs(
  query: AuditLogQuery,
): Promise<AuditLogListResponse> {
  const db = getDb();
  const { SHOP_TIMEZONE } = getServerEnv();
  const { startUtc, endUtcExclusive } = resolveBusinessDateBounds(
    query.from,
    query.to,
    SHOP_TIMEZONE,
  );

  const conditions = [];

  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(
      or(
        like(auditLogs.summary, pattern),
        like(auditLogs.action, pattern),
        like(auditLogs.entityId, pattern),
        like(users.fullName, pattern),
        like(users.username, pattern),
      ),
    );
  }

  if (query.module !== "all") {
    conditions.push(eq(auditLogs.module, query.module));
  }

  if (startUtc) {
    conditions.push(gte(auditLogs.createdAt, startUtc));
  }

  if (endUtcExclusive) {
    conditions.push(lt(auditLogs.createdAt, endUtcExclusive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const offset = (query.page - 1) * query.pageSize;
  const todayStartUtc = businessDateStartToUtc(
    getTodayBusinessDate(SHOP_TIMEZONE),
    SHOP_TIMEZONE,
  );

  const [countRows, rows, todayRows, authRows, opRows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)` })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(whereClause),
    db
      .select({
        id: auditLogs.id,
        userId: auditLogs.userId,
        actorName: users.fullName,
        actorUsername: users.username,
        module: auditLogs.module,
        action: auditLogs.action,
        entityId: auditLogs.entityId,
        summary: auditLogs.summary,
        metadata: auditLogs.metadata,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(query.pageSize)
      .offset(offset),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(auditLogs)
      .where(gte(auditLogs.createdAt, todayStartUtc)),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(auditLogs)
      .where(eq(auditLogs.module, "auth")),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(auditLogs)
      .where(inArray(auditLogs.module, ["orders", "products", "inventory"])),
  ]);

  const total = Number(countRows[0]?.total ?? 0);

  const items: AuditLogItem[] = rows.map((row) => ({
    ...row,
    // Never expose raw internal/client IP addresses or unsanitized metadata to browser clients.
    ipAddress: null,
    metadata: sanitizeAuditMetadata(row.metadata),
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    items,
    summary: {
      totalMatching: total,
      todayEvents: Number(todayRows[0]?.cnt ?? 0),
      authEvents: Number(authRows[0]?.cnt ?? 0),
      operationalEvents: Number(opRows[0]?.cnt ?? 0),
    },
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}
