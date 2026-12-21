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

  // Schedules & Events
  SCHEDULES_VIEW: "schedules.view",
  SCHEDULES_MANAGE: "schedules.manage",

  // Expenses & Costs
  EXPENSES_VIEW: "expenses.view",
  EXPENSES_MANAGE: "expenses.manage",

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

export const PERMISSION_MODULE_ORDER = [
  "orders",
  "products",
  "schedules",
  "expenses",
  "dashboard",
  "reports",
  "users",
  "roles",
  "audit_logs",
] as const;

export const PERMISSION_MODULE_LABELS: Record<string, string> = {
  orders: "Point of Sale & Orders",
  products: "Inventory & Products",
  schedules: "Schedules & Events",
  expenses: "Expenses & Profit",
  dashboard: "Sales Dashboard",
  reports: "Reports",
  users: "Staff Users",
  roles: "Roles & Permissions",
  audit_logs: "Activity History",
};

export const PERMISSION_INFO: Record<
  PermissionKey,
  { module: string; label: string; description: string }
> = {
  [PERMISSIONS.ORDERS_CREATE]: {
    module: "orders",
    label: "Process POS Sales",
    description: "Ring up customer orders and deduct stock at checkout",
  },
  [PERMISSIONS.ORDERS_VIEW]: {
    module: "orders",
    label: "View Orders & Receipts",
    description: "Browse past orders and print customer receipts",
  },
  [PERMISSIONS.ORDERS_VOID]: {
    module: "orders",
    label: "Void Orders",
    description: "Cancel completed orders and return items to stock",
  },
  [PERMISSIONS.PRODUCTS_VIEW]: {
    module: "products",
    label: "View Inventory",
    description: "See products, prices, and available stock",
  },
  [PERMISSIONS.PRODUCTS_CREATE]: {
    module: "products",
    label: "Add Products",
    description: "Add new items to the menu and inventory",
  },
  [PERMISSIONS.PRODUCTS_UPDATE]: {
    module: "products",
    label: "Edit Products",
    description: "Update product details, prices, and low-stock alerts",
  },
  [PERMISSIONS.PRODUCTS_ADJUST_STOCK]: {
    module: "products",
    label: "Adjust Stock",
    description: "Restock, deduct, or update product quantities",
  },
  [PERMISSIONS.PRODUCTS_DELETE]: {
    module: "products",
    label: "Archive Products",
    description: "Hide products from the POS menu",
  },
  [PERMISSIONS.SCHEDULES_VIEW]: {
    module: "schedules",
    label: "View Schedules",
    description: "See delivery dates, booth events, and baking prep plans",
  },
  [PERMISSIONS.SCHEDULES_MANAGE]: {
    module: "schedules",
    label: "Manage Schedules",
    description: "Add, edit, complete, or cancel scheduled deliveries and events",
  },
  [PERMISSIONS.EXPENSES_VIEW]: {
    module: "expenses",
    label: "View Expenses & Profit",
    description: "See bakery spending, cost categories, and net profit summary",
  },
  [PERMISSIONS.EXPENSES_MANAGE]: {
    module: "expenses",
    label: "Manage Expenses",
    description: "Record, edit, or remove bakery expenses and operating costs",
  },
  [PERMISSIONS.DASHBOARD_VIEW]: {
    module: "dashboard",
    label: "View Sales Dashboard",
    description: "See daily sales summaries, trends, and top items",
  },
  [PERMISSIONS.REPORTS_VIEW]: {
    module: "reports",
    label: "View & Export Reports",
    description: "Access sales, product, and stock value reports",
  },
  [PERMISSIONS.USERS_VIEW]: {
    module: "users",
    label: "View Staff Accounts",
    description: "See the list of staff accounts and their roles",
  },
  [PERMISSIONS.USERS_CREATE]: {
    module: "users",
    label: "Add Staff Accounts",
    description: "Create new staff logins",
  },
  [PERMISSIONS.USERS_UPDATE]: {
    module: "users",
    label: "Edit Staff Accounts",
    description: "Update staff details, roles, or reset passwords",
  },
  [PERMISSIONS.USERS_DELETE]: {
    module: "users",
    label: "Deactivate Staff",
    description: "Sign staff out and disable their login",
  },
  [PERMISSIONS.ROLES_VIEW]: {
    module: "roles",
    label: "View Roles",
    description: "See staff roles and what each role can access",
  },
  [PERMISSIONS.ROLES_CREATE]: {
    module: "roles",
    label: "Create Roles",
    description: "Add new custom staff roles",
  },
  [PERMISSIONS.ROLES_UPDATE]: {
    module: "roles",
    label: "Edit Roles",
    description: "Rename roles and change their permissions",
  },
  [PERMISSIONS.ROLES_DELETE]: {
    module: "roles",
    label: "Delete Roles",
    description: "Remove custom roles with no assigned staff",
  },
  [PERMISSIONS.AUDIT_LOGS_VIEW]: {
    module: "audit_logs",
    label: "View Activity History",
    description: "Review staff sign-ins, orders, and system changes",
  },
};

const PERMISSION_SET: ReadonlySet<string> = new Set(ALL_PERMISSIONS);

export function isPermissionKey(value: string): value is PermissionKey {
  return PERMISSION_SET.has(value);
}

export const SYSTEM_ROLES = {
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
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
