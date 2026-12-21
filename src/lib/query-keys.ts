/**
 * Centralized TanStack Query key factory.
 * Keeps cache invalidation consistent across POS, Inventory, Dashboard, Reports, and Audit Logs.
 */
export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    session: () => [...queryKeys.auth.all, "session"] as const,
  },
  account: {
    all: ["account"] as const,
    security: () => [...queryKeys.account.all, "security"] as const,
  },
  categories: {
    all: ["categories"] as const,
    list: (includeInactive = false) =>
      [...queryKeys.categories.all, { includeInactive }] as const,
  },
  products: {
    all: ["products"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.products.all, "list", filters ?? {}] as const,
    detail: (id: number | string) =>
      [...queryKeys.products.all, "detail", id] as const,
  },
  cookieBoxes: {
    all: ["cookie-boxes"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.cookieBoxes.all, "list", filters ?? {}] as const,
  },
  lowStock: {
    all: ["low-stock"] as const,
  },
  schedules: {
    all: ["schedules"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.schedules.all, "list", filters ?? {}] as const,
  },
  expenses: {
    all: ["expenses"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.expenses.all, "list", filters ?? {}] as const,
  },
  notifications: {
    all: ["notifications"] as const,
  },
  orders: {
    all: ["orders"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.orders.all, "list", filters ?? {}] as const,
    detail: (id: number | string) =>
      [...queryKeys.orders.all, "detail", id] as const,
    receipt: (id: number | string) =>
      [...queryKeys.orders.all, "receipt", id] as const,
  },
  dashboard: {
    all: ["dashboard"] as const,
    summary: (filters?: Record<string, unknown>) =>
      [...queryKeys.dashboard.all, "summary", filters ?? {}] as const,
  },
  reports: {
    all: ["reports"] as const,
    byType: (type: string, filters?: Record<string, unknown>) =>
      [...queryKeys.reports.all, type, filters ?? {}] as const,
  },
  auditLogs: {
    all: ["audit-logs"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.auditLogs.all, "list", filters ?? {}] as const,
  },
  users: {
    all: ["users"] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.users.all, "list", filters ?? {}] as const,
  },
  roles: {
    all: ["roles"] as const,
    list: () => [...queryKeys.roles.all, "list"] as const,
  },
} as const;

/**
 * Query root keys that must be invalidated immediately after a successful POS checkout.
 */
export const POST_CHECKOUT_INVALIDATION_KEYS = [
  queryKeys.products.all,
  queryKeys.lowStock.all,
  queryKeys.notifications.all,
  queryKeys.orders.all,
  queryKeys.expenses.all,
  queryKeys.dashboard.all,
  queryKeys.reports.all,
  queryKeys.auditLogs.all,
] as const;
