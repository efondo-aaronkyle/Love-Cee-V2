import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  enableTotpSchema,
  passkeyNameSchema,
  verifyMfaTotpLoginSchema,
} from "../schemas";

describe("account security schemas", () => {
  it("validates change password rules", () => {
    const valid = changePasswordSchema.safeParse({
      currentPassword: "OldPassword123!",
      newPassword: "NewPassword456!",
      confirmPassword: "NewPassword456!",
      revokeOtherSessions: true,
    });
    expect(valid.success).toBe(true);

    const mismatch = changePasswordSchema.safeParse({
      currentPassword: "OldPassword123!",
      newPassword: "NewPassword456!",
      confirmPassword: "DifferentPassword!",
      revokeOtherSessions: true,
    });
    expect(mismatch.success).toBe(false);

    const samePassword = changePasswordSchema.safeParse({
      currentPassword: "SamePassword123!",
      newPassword: "SamePassword123!",
      confirmPassword: "SamePassword123!",
      revokeOtherSessions: true,
    });
    expect(samePassword.success).toBe(false);
  });

  it("validates 6-digit TOTP and 8-character recovery codes", () => {
    expect(enableTotpSchema.safeParse({ code: "123 456" }).success).toBe(true);
    expect(enableTotpSchema.safeParse({ code: "12345" }).success).toBe(false);

    expect(
      verifyMfaTotpLoginSchema.safeParse({
        code: "123456",
        isRecoveryCode: false,
      }).success,
    ).toBe(true);

    expect(
      verifyMfaTotpLoginSchema.safeParse({
        code: "ABCD-EFGH",
        isRecoveryCode: true,
      }).success,
    ).toBe(true);

    expect(
      verifyMfaTotpLoginSchema.safeParse({
        code: "SHORT",
        isRecoveryCode: true,
      }).success,
    ).toBe(false);
  });

  it("validates passkey device names", () => {
    expect(passkeyNameSchema.safeParse({ name: "Shop Laptop" }).success).toBe(
      true,
    );
    expect(passkeyNameSchema.safeParse({ name: "   " }).success).toBe(false);
  });
});
