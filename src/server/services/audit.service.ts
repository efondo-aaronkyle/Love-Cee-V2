import "server-only";
import { eq } from "drizzle-orm";
import type {
  AuditablePage,
  RecordViewEventInput,
} from "@/features/audit-logs/schemas";
import { sanitizeAuditMetadata } from "@/lib/audit-sanitize";
import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import type { AuthActor } from "@/server/auth/session";
import { getDb, type Database } from "@/server/db";
import {
  auditLogs,
  expenses,
  orders,
  products,
  roles,
  schedules,
  users,
} from "@/server/db/schema";

type AuditExecutor = Pick<Database, "insert">;

export type AuditModule =
  | "auth"
  | "dashboard"
  | "products"
  | "inventory"
  | "schedules"
  | "expenses"
  | "orders"
  | "reports"
  | "users"
  | "roles"
  | "audit_logs";

export interface RecordAuditLogInput {
  userId: number | null;
  module: AuditModule;
  action: string;
  entityId?: string | number | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

const VIEW_DEDUP_WINDOW_MS = 10_000;
const MAX_DEDUP_ENTRIES = 1_000;
const recentViewEvents = new Map<string, number>();

function isDuplicateViewEvent(dedupKey: string): boolean {
  const now = Date.now();
  const previous = recentViewEvents.get(dedupKey);
  if (previous !== undefined && now - previous < VIEW_DEDUP_WINDOW_MS) {
    return true;
  }

  if (recentViewEvents.size >= MAX_DEDUP_ENTRIES) {
    for (const [key, ts] of recentViewEvents) {
      if (now - ts >= VIEW_DEDUP_WINDOW_MS) {
        recentViewEvents.delete(key);
      }
    }
  }

  recentViewEvents.set(dedupKey, now);
  return false;
}

/**
 * Records an immutable audit trail entry with defense-in-depth metadata sanitization.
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
    metadata: sanitizeAuditMetadata(input.metadata),
    ipAddress: input.ipAddress ? input.ipAddress.slice(0, 64) : null,
  });
}

/**
 * Deduplicated view audit logger to avoid duplicate rows from StrictMode or rapid re-renders.
 */
export async function recordViewAuditLog(
  input: RecordAuditLogInput,
): Promise<boolean> {
  const dedupKey = `${input.userId ?? "anon"}:${input.module}:${input.action}:${input.entityId ?? "page"}`;
  if (isDuplicateViewEvent(dedupKey)) {
    return false;
  }

  const db = getDb();
  await recordAuditLog(db, input);
  return true;
}

const PAGE_AUDIT_CONFIG: Record<
  AuditablePage,
  { module: AuditModule; permission: PermissionKey; label: string; path: string }
> = {
  pos: {
    module: "orders",
    permission: PERMISSIONS.ORDERS_CREATE,
    label: "Point of Sale",
    path: "/pos",
  },
  inventory: {
    module: "inventory",
    permission: PERMISSIONS.PRODUCTS_VIEW,
    label: "Inventory Management",
    path: "/inventory",
  },
  schedules: {
    module: "schedules",
    permission: PERMISSIONS.SCHEDULES_VIEW,
    label: "Schedules",
    path: "/schedules",
  },
  expenses: {
    module: "expenses",
    permission: PERMISSIONS.EXPENSES_VIEW,
    label: "Expenses",
    path: "/expenses",
  },
  dashboard: {
    module: "dashboard",
    permission: PERMISSIONS.DASHBOARD_VIEW,
    label: "Sales Dashboard",
    path: "/dashboard",
  },
  reports: {
    module: "reports",
    permission: PERMISSIONS.REPORTS_VIEW,
    label: "Reports",
    path: "/reports",
  },
  users: {
    module: "users",
    permission: PERMISSIONS.USERS_VIEW,
    label: "Staff Users",
    path: "/users",
  },
  roles: {
    module: "roles",
    permission: PERMISSIONS.ROLES_VIEW,
    label: "Roles & Permissions",
    path: "/roles",
  },
  "audit-logs": {
    module: "audit_logs",
    permission: PERMISSIONS.AUDIT_LOGS_VIEW,
    label: "Audit Logs",
    path: "/audit-logs",
  },
};

/**
 * Validates RBAC and entity existence server-side before recording a page or entity view.
 * Returns `false` silently when unauthorized, missing, or deduplicated to prevent ID enumeration.
 */
export async function recordValidatedViewEvent(
  actor: AuthActor,
  input: RecordViewEventInput,
  ipAddress: string | null,
): Promise<boolean> {
  if (input.kind === "page") {
    const config = PAGE_AUDIT_CONFIG[input.page];
    if (!hasPermission(actor.permissions, config.permission)) {
      return false;
    }

    return recordViewAuditLog({
      userId: actor.id,
      module: config.module,
      action: "page_view",
      summary: `Viewed ${config.label} page`,
      metadata: { page: config.path },
      ipAddress,
    });
  }

  const db = getDb();

  if (input.entityType === "product") {
    if (!hasPermission(actor.permissions, PERMISSIONS.PRODUCTS_VIEW)) {
      return false;
    }
    const [prod] = await db
      .select({ id: products.id, sku: products.sku, name: products.name })
      .from(products)
      .where(eq(products.id, input.entityId))
      .limit(1);
    if (!prod) return false;

    return recordViewAuditLog({
      userId: actor.id,
      module: "products",
      action: "view",
      entityId: prod.id,
      summary: `Viewed product ${prod.name} (${prod.sku})`,
      metadata: { sku: prod.sku },
      ipAddress,
    });
  }

  if (input.entityType === "schedule") {
    if (!hasPermission(actor.permissions, PERMISSIONS.SCHEDULES_VIEW)) {
      return false;
    }
    const [sched] = await db
      .select({
        id: schedules.id,
        title: schedules.title,
        scheduledDate: schedules.scheduledDate,
      })
      .from(schedules)
      .where(eq(schedules.id, input.entityId))
      .limit(1);
    if (!sched) return false;

    return recordViewAuditLog({
      userId: actor.id,
      module: "schedules",
      action: "view",
      entityId: sched.id,
      summary: `Viewed schedule "${sched.title}" (${sched.scheduledDate})`,
      metadata: { scheduledDate: sched.scheduledDate },
      ipAddress,
    });
  }

  if (input.entityType === "expense") {
    if (!hasPermission(actor.permissions, PERMISSIONS.EXPENSES_VIEW)) {
      return false;
    }
    const [exp] = await db
      .select({
        id: expenses.id,
        title: expenses.title,
        expenseDate: expenses.expenseDate,
        amountCents: expenses.amountCents,
      })
      .from(expenses)
      .where(eq(expenses.id, input.entityId))
      .limit(1);
    if (!exp) return false;

    return recordViewAuditLog({
      userId: actor.id,
      module: "expenses",
      action: "view",
      entityId: exp.id,
      summary: `Viewed expense "${exp.title}" (${exp.expenseDate})`,
      metadata: { expenseDate: exp.expenseDate, amountCents: exp.amountCents },
      ipAddress,
    });
  }

  if (input.entityType === "user") {
    if (!hasPermission(actor.permissions, PERMISSIONS.USERS_VIEW)) {
      return false;
    }
    const [staff] = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(eq(users.id, input.entityId))
      .limit(1);
    if (!staff) return false;

    return recordViewAuditLog({
      userId: actor.id,
      module: "users",
      action: "view",
      entityId: staff.id,
      summary: `Viewed staff account @${staff.username}`,
      metadata: { username: staff.username },
      ipAddress,
    });
  }

  if (input.entityType === "role") {
    if (!hasPermission(actor.permissions, PERMISSIONS.ROLES_VIEW)) {
      return false;
    }
    const [role] = await db
      .select({
        id: roles.id,
        name: roles.name,
        displayName: roles.displayName,
      })
      .from(roles)
      .where(eq(roles.id, input.entityId))
      .limit(1);
    if (!role) return false;

    return recordViewAuditLog({
      userId: actor.id,
      module: "roles",
      action: "view",
      entityId: role.id,
      summary: `Viewed role ${role.displayName}`,
      metadata: { roleName: role.name },
      ipAddress,
    });
  }

  if (input.entityType === "order") {
    if (!hasPermission(actor.permissions, PERMISSIONS.ORDERS_VIEW)) {
      return false;
    }
    const [order] = await db
      .select({
        id: orders.id,
        receiptNumber: orders.receiptNumber,
        status: orders.status,
      })
      .from(orders)
      .where(eq(orders.id, input.entityId))
      .limit(1);
    if (!order) return false;

    return recordViewAuditLog({
      userId: actor.id,
      module: "orders",
      action: "view",
      entityId: order.id,
      summary: `Viewed order ${order.receiptNumber}`,
      metadata: { receiptNumber: order.receiptNumber, status: order.status },
      ipAddress,
    });
  }

  if (input.entityType === "audit_log") {
    if (!hasPermission(actor.permissions, PERMISSIONS.AUDIT_LOGS_VIEW)) {
      return false;
    }
    const [entry] = await db
      .select({
        id: auditLogs.id,
        module: auditLogs.module,
        action: auditLogs.action,
      })
      .from(auditLogs)
      .where(eq(auditLogs.id, input.entityId))
      .limit(1);
    if (!entry) return false;

    return recordViewAuditLog({
      userId: actor.id,
      module: "audit_logs",
      action: "view",
      entityId: entry.id,
      summary: `Inspected audit event #${entry.id}`,
      metadata: { targetModule: entry.module, targetAction: entry.action },
      ipAddress,
    });
  }

  return false;
}
