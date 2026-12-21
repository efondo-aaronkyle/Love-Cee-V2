import { z } from "zod";

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Enter your current password")
      .max(128, "Password is too long"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128, "Password is too long"),
    confirmPassword: z
      .string()
      .min(1, "Confirm your new password")
      .max(128, "Password is too long"),
    revokeOtherSessions: z.boolean(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const enableTotpSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((val) => val.replace(/\s+/g, ""))
    .refine((val) => /^\d{6}$/.test(val), {
      message: "Enter the 6-digit code from your authenticator app",
    }),
});

export type EnableTotpInput = z.infer<typeof enableTotpSchema>;

export const confirmPasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Enter your current password to confirm")
    .max(128, "Password is too long"),
});

export type ConfirmPasswordInput = z.infer<typeof confirmPasswordSchema>;

export const verifyMfaTotpLoginSchema = z
  .object({
    code: z.string().trim().min(1, "Enter your verification code").max(32),
    isRecoveryCode: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    const compact = data.code.replace(/[\s-]+/g, "");
    if (data.isRecoveryCode) {
      if (!/^[a-zA-Z0-9]{8}$/.test(compact)) {
        ctx.addIssue({
          code: "custom",
          path: ["code"],
          message: "Enter an 8-character backup code (e.g. ABCD-EFGH)",
        });
      }
    } else if (!/^\d{6}$/.test(compact)) {
      ctx.addIssue({
        code: "custom",
        path: ["code"],
        message: "Enter the 6-digit code from your authenticator app",
      });
    }
  });

export type VerifyMfaTotpLoginInput = z.infer<typeof verifyMfaTotpLoginSchema>;

export const passkeyNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give this passkey a name (e.g. Work Laptop or iPhone)")
    .max(100, "Passkey name is too long"),
});

export type PasskeyNameInput = z.infer<typeof passkeyNameSchema>;
