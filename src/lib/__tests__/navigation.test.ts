import { describe, expect, it } from "vitest";
import {
  getAccessibleNavItems,
  getDefaultRouteForPermissions,
} from "@/lib/navigation";
import { ALL_PERMISSIONS, PERMISSIONS } from "@/lib/permissions";

describe("permission-driven navigation", () => {
  it("shows all 9 modules for superadmin permissions", () => {
    const items = getAccessibleNavItems(ALL_PERMISSIONS);
    expect(items).toHaveLength(9);
    expect(getDefaultRouteForPermissions(ALL_PERMISSIONS)).toBe("/pos");
  });

  it("restricts navigation for cashier permissions", () => {
    const cashierPerms = [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.ORDERS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
    ];
    const items = getAccessibleNavItems(cashierPerms);
    expect(items.map((item) => item.href)).toEqual(["/pos", "/inventory"]);
    expect(getDefaultRouteForPermissions(cashierPerms)).toBe("/pos");
  });

  it("routes inventory clerk to /inventory when POS checkout is not granted", () => {
    const clerkPerms = [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.PRODUCTS_UPDATE,
      PERMISSIONS.REPORTS_VIEW,
    ];
    const items = getAccessibleNavItems(clerkPerms);
    expect(items.map((item) => item.href)).toEqual(["/inventory", "/reports"]);
    expect(getDefaultRouteForPermissions(clerkPerms)).toBe("/inventory");
  });
});
