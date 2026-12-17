import { z } from "zod";
import { ALL_PERMISSIONS, type PermissionKey } from "@/lib/permissions";

const permissionKeySchema = z.enum(
  ALL_PERMISSIONS as [PermissionKey, ...PermissionKey[]],
);

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Role key must be at least 2 characters")
    .max(64, "Role key is too long")
    .regex(
      /^[a-z0-9_]+$/,
      "Use lowercase letters, numbers, and underscores (e.g. shift_lead)",
    ),
  displayName: z
    .string()
    .trim()
    .min(2, "Display name is required")
    .max(100, "Display name is too long"),
  description: z
    .string()
    .trim()
    .max(255, "Description must be 255 characters or fewer")
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  permissionKeys: z.array(permissionKeySchema).default([]),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name is required")
    .max(100, "Display name is too long"),
  description: z
    .string()
    .trim()
    .max(255, "Description must be 255 characters or fewer")
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  permissionKeys: z.array(permissionKeySchema),
});

export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
