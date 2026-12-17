import { describe, expect, it } from "vitest";
import { auditLogQuerySchema } from "@/features/audit-logs/schemas";
import { createRoleSchema, updateRoleSchema } from "@/features/roles/schemas";
import { createUserSchema, updateUserSchema } from "@/features/users/schemas";
import { PERMISSIONS } from "@/lib/permissions";

describe("users validation schemas", () => {
  it("normalizes username and email to lowercase and requires 8+ char password", () => {
    const valid = createUserSchema.safeParse({
      fullName: "Ana Reyes",
      username: "Ana.Cashier",
      email: "ANA@LoveCee.Local",
      password: "Password123!",
      roleId: 3,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.username).toBe("ana.cashier");
      expect(valid.data.email).toBe("ana@lovecee.local");
    }

    const shortPass = createUserSchema.safeParse({
      fullName: "Ana",
      username: "ana",
      email: "ana@lovecee.local",
      password: "short",
      roleId: 3,
    });
    expect(shortPass.success).toBe(false);
  });

  it("allows blank optional password on user update", () => {
    const result = updateUserSchema.safeParse({
      fullName: "Ana Reyes",
      username: "ana",
      email: "ana@lovecee.local",
      password: "",
      roleId: 3,
      isActive: true,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.password).toBeUndefined();
    }
  });
});

describe("roles & audit logs schemas", () => {
  it("validates role key format and strict permission key enum", () => {
    expect(
      createRoleSchema.safeParse({
        name: "shift_lead",
        displayName: "Shift Lead",
        permissionKeys: [PERMISSIONS.ORDERS_CREATE, PERMISSIONS.PRODUCTS_VIEW],
      }).success,
    ).toBe(true);

    expect(
      updateRoleSchema.safeParse({
        displayName: "Bad Perm Role",
        permissionKeys: ["not.a.real.permission"],
      }).success,
    ).toBe(false);
  });

  it("parses audit log query defaults cleanly", () => {
    const parsed = auditLogQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.module).toBe("all");
      expect(parsed.data.page).toBe(1);
    }
  });
});
