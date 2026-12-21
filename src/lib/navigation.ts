import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";

export type NavIconName =
  | "store"
  | "package"
  | "calendar-days"
  | "layout-dashboard"
  | "wallet"
  | "receipt-text"
  | "users"
  | "shield-check"
  | "clipboard-list";

export interface NavItem {
  title: string;
  href: string;
  description: string;
  icon: NavIconName;
  permission: PermissionKey;
  group: "operations" | "insights" | "administration";
}

export const DASHBOARD_NAV_ITEMS: readonly NavItem[] = [
  {
    title: "Point of Sale",
    href: "/pos",
    description: "Counter checkout and receipts",
    icon: "store",
    permission: PERMISSIONS.ORDERS_CREATE,
    group: "operations",
  },
  {
    title: "Inventory",
    href: "/inventory",
    description: "Products, stock levels, and adjustments",
    icon: "package",
    permission: PERMISSIONS.PRODUCTS_VIEW,
    group: "operations",
  },
  {
    title: "Schedules",
    href: "/schedules",
    description: "Deliveries, booth events, and baking prep",
    icon: "calendar-days",
    permission: PERMISSIONS.SCHEDULES_VIEW,
    group: "operations",
  },
  {
    title: "Dashboard",
    href: "/dashboard",
    description: "Sales KPIs and order history",
    icon: "layout-dashboard",
    permission: PERMISSIONS.DASHBOARD_VIEW,
    group: "insights",
  },
  {
    title: "Expenses",
    href: "/expenses",
    description: "Bakery costs and net profit tracking",
    icon: "wallet",
    permission: PERMISSIONS.EXPENSES_VIEW,
    group: "insights",
  },
  {
    title: "Reports",
    href: "/reports",
    description: "Sales, product, and valuation reports",
    icon: "receipt-text",
    permission: PERMISSIONS.REPORTS_VIEW,
    group: "insights",
  },
  {
    title: "Users",
    href: "/users",
    description: "Staff accounts and access status",
    icon: "users",
    permission: PERMISSIONS.USERS_VIEW,
    group: "administration",
  },
  {
    title: "Roles & Permissions",
    href: "/roles",
    description: "Role access matrix",
    icon: "shield-check",
    permission: PERMISSIONS.ROLES_VIEW,
    group: "administration",
  },
  {
    title: "Audit Logs",
    href: "/audit-logs",
    description: "Immutable activity trail",
    icon: "clipboard-list",
    permission: PERMISSIONS.AUDIT_LOGS_VIEW,
    group: "administration",
  },
] as const;

export function getAccessibleNavItems(
  granted: ReadonlySet<string> | readonly string[],
): NavItem[] {
  return DASHBOARD_NAV_ITEMS.filter((item) =>
    hasPermission(granted, item.permission),
  );
}

export function getDefaultRouteForPermissions(
  granted: ReadonlySet<string> | readonly string[],
): string {
  const accessible = getAccessibleNavItems(granted);
  return accessible[0]?.href ?? "/login";
}
