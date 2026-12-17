import { describe, expect, it } from "vitest";
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from "@/lib/permissions";

describe("RBAC permissions registry", () => {
  it("defines unique permission keys across all modules", () => {
    const unique = new Set(ALL_PERMISSIONS);
    expect(unique.size).toBe(ALL_PERMISSIONS.length);
    expect(ALL_PERMISSIONS.length).toBeGreaterThanOrEqual(16);
  });

  it("evaluates single, any, and all permission checks", () => {
    const cashierPerms = new Set<string>([
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.ORDERS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
    ]);

    expect(hasPermission(cashierPerms, PERMISSIONS.ORDERS_CREATE)).toBe(true);
    expect(hasPermission(cashierPerms, PERMISSIONS.PRODUCTS_DELETE)).toBe(
      false,
    );
    expect(
      hasAnyPermission(cashierPerms, [
        PERMISSIONS.REPORTS_VIEW,
        PERMISSIONS.ORDERS_CREATE,
      ]),
    ).toBe(true);
    expect(
      hasAllPermissions(cashierPerms, [
        PERMISSIONS.PRODUCTS_VIEW,
        PERMISSIONS.ORDERS_CREATE,
      ]),
    ).toBe(true);
    expect(
      hasAllPermissions(cashierPerms, [
        PERMISSIONS.PRODUCTS_VIEW,
        PERMISSIONS.USERS_CREATE,
      ]),
    ).toBe(false);
  });
});
