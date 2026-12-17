/**
 * Single Source of Truth for Love Cee V2 RBAC permission keys.
 * Shared across database seeding, backend authorization guards,
 * navigation filtering, and client PermissionGate checks.
 */
export const PERMISSIONS = {
  // Inventory / Products
  PRODUCTS_VIEW: "products.view",
  PRODUCTS_CREATE: "products.create",
  PRODUCTS_UPDATE: "products.update",
  PRODUCTS_DELETE: "products.delete",
  PRODUCTS_ADJUST_STOCK: "products.adjust_stock",

  // POS & Orders
  ORDERS_VIEW: "orders.view",
  ORDERS_CREATE: "orders.create",
  ORDERS_VOID: "orders.void",

  // Analytics & Governance
  DASHBOARD_VIEW: "dashboard.view",
  REPORTS_VIEW: "reports.view",
  AUDIT_LOGS_VIEW: "audit_logs.view",

  // User & Role Administration
  USERS_VIEW: "users.view",
  USERS_CREATE: "users.create",
  USERS_UPDATE: "users.update",
  USERS_DELETE: "users.delete",

  ROLES_VIEW: "roles.view",
  ROLES_CREATE: "roles.create",
  ROLES_UPDATE: "roles.update",
  ROLES_DELETE: "roles.delete",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: readonly PermissionKey[] =
  Object.values(PERMISSIONS);

const PERMISSION_SET: ReadonlySet<string> = new Set(ALL_PERMISSIONS);

export function isPermissionKey(value: string): value is PermissionKey {
  return PERMISSION_SET.has(value);
}

export const SYSTEM_ROLES = {
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
  CASHIER: "cashier",
  INVENTORY_CLERK: "inventory_clerk",
} as const;

export type SystemRoleName = (typeof SYSTEM_ROLES)[keyof typeof SYSTEM_ROLES];

export function hasPermission(
  granted: ReadonlySet<string> | readonly string[],
  required: PermissionKey,
): boolean {
  if ("has" in granted) {
    return granted.has(required);
  }
  return granted.includes(required);
}

export function hasAnyPermission(
  granted: ReadonlySet<string> | readonly string[],
  required: readonly PermissionKey[],
): boolean {
  if (required.length === 0) {
    return true;
  }
  return required.some((permission) => hasPermission(granted, permission));
}

export function hasAllPermissions(
  granted: ReadonlySet<string> | readonly string[],
  required: readonly PermissionKey[],
): boolean {
  return required.every((permission) => hasPermission(granted, permission));
}
