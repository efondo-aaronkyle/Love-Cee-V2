import { z } from "zod";

const usernameField = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters")
  .max(64, "Username is too long")
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    "Username may only contain letters, numbers, dots, hyphens, and underscores",
  )
  .transform((val) => val.toLowerCase());

const emailField = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(191, "Email is too long")
  .transform((val) => val.toLowerCase());

export const createUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name is required")
    .max(120, "Full name is too long"),
  username: usernameField,
  email: emailField,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  roleId: z.coerce.number().int().positive("Select a role"),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name is required")
    .max(120, "Full name is too long"),
  username: usernameField,
  email: emailField,
  password: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128, "Password is too long")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  roleId: z.coerce.number().int().positive("Select a role"),
  isActive: z.boolean(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const userListQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(""),
  status: z.enum(["all", "active", "inactive"]).optional().default("all"),
});

export type UserListQuery = z.infer<typeof userListQuerySchema>;
