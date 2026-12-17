import "server-only";
import { type Database } from "@/server/db";
import { auditLogs } from "@/server/db/schema";

type AuditExecutor = Pick<Database, "insert">;

export interface RecordAuditLogInput {
  userId: number | null;
  module:
    | "auth"
    | "products"
    | "inventory"
    | "orders"
    | "users"
    | "roles"
    | "reports";
  action: string;
  entityId?: string | number | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/**
 * Records an immutable audit trail entry.
 * Pass the active Drizzle transaction (`tx`) whenever invoked inside a mutation
 * so audit history never drifts from committed database state.
 */
export async function recordAuditLog(
  executor: AuditExecutor,
  input: RecordAuditLogInput,
): Promise<void> {
  await executor.insert(auditLogs).values({
    userId: input.userId,
    module: input.module,
    action: input.action,
    entityId:
      input.entityId !== undefined && input.entityId !== null
        ? String(input.entityId)
        : null,
    summary: input.summary.slice(0, 255),
    metadata: input.metadata ?? null,
    ipAddress: input.ipAddress ? input.ipAddress.slice(0, 64) : null,
  });
}
