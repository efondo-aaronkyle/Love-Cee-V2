import {
  bigint,
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const roles = mysqlTable(
  "roles",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    name: varchar("name", { length: 64 }).notNull(),
    displayName: varchar("display_name", { length: 100 }).notNull(),
    description: varchar("description", { length: 255 }),
    isSystem: boolean("is_system").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("uq_roles_name").on(table.name)],
);

export const permissions = mysqlTable(
  "permissions",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    key: varchar("permission_key", { length: 100 }).notNull(),
    module: varchar("module", { length: 64 }).notNull(),
    description: varchar("description", { length: 255 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_permissions_key").on(table.key),
    index("idx_permissions_module").on(table.module),
  ],
);

export const rolePermissions = mysqlTable(
  "role_permissions",
  {
    roleId: int("role_id", { unsigned: true })
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: int("permission_id", { unsigned: true })
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({
      name: "pk_role_permissions",
      columns: [table.roleId, table.permissionId],
    }),
    index("idx_role_permissions_permission_id").on(table.permissionId),
  ],
);

export const users = mysqlTable(
  "users",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    roleId: int("role_id", { unsigned: true })
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    username: varchar("username", { length: 64 }).notNull(),
    email: varchar("email", { length: 191 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    totpSecretEncrypted: varchar("totp_secret_encrypted", { length: 255 }),
    totpEnabled: boolean("totp_enabled").default(false).notNull(),
    totpEnabledAt: timestamp("totp_enabled_at"),
    totpLastUsedStep: int("totp_last_used_step", { unsigned: true }),
    isActive: boolean("is_active").default(true).notNull(),
    lastLoginAt: timestamp("last_login_at"),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_users_username").on(table.username),
    uniqueIndex("uq_users_email").on(table.email),
    index("idx_users_role_id").on(table.roleId),
    index("idx_users_is_active").on(table.isActive),
  ],
);

export const sessions = mysqlTable(
  "sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: int("user_id", { unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_sessions_user_id").on(table.userId),
    index("idx_sessions_expires_at").on(table.expiresAt),
  ],
);

export const userMfaRecoveryCodes = mysqlTable(
  "user_mfa_recovery_codes",
  {
    id: int("id", { unsigned: true }).autoincrement().primaryKey(),
    userId: int("user_id", { unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: varchar("code_hash", { length: 255 }).notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_mfa_recovery_user_used").on(table.userId, table.usedAt),
  ],
);

export const userPasskeys = mysqlTable(
  "user_passkeys",
  {
    id: varchar("id", { length: 255 }).primaryKey(),
    userId: int("user_id", { unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    publicKey: text("public_key").notNull(),
    counter: bigint("counter", { mode: "number", unsigned: true })
      .default(0)
      .notNull(),
    deviceType: varchar("device_type", { length: 32 }).notNull(),
    backedUp: boolean("backed_up").default(false).notNull(),
    transports: json("transports").$type<string[]>(),
    lastUsedAt: timestamp("last_used_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("idx_user_passkeys_user_id").on(table.userId)],
);

export const authChallenges = mysqlTable(
  "auth_challenges",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: int("user_id", { unsigned: true }).references(() => users.id, {
      onDelete: "cascade",
    }),
    purpose: mysqlEnum("purpose", [
      "passkey_register",
      "passkey_login",
    ]).notNull(),
    challenge: varchar("challenge", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    consumedAt: timestamp("consumed_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_auth_challenges_purpose_exp").on(table.purpose, table.expiresAt),
    index("idx_auth_challenges_user_id").on(table.userId),
  ],
);

export type Role = typeof roles.$inferSelect;
export type NewRole = typeof roles.$inferInsert;
export type Permission = typeof permissions.$inferSelect;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type UserMfaRecoveryCode = typeof userMfaRecoveryCodes.$inferSelect;
export type UserPasskey = typeof userPasskeys.$inferSelect;
export type AuthChallenge = typeof authChallenges.$inferSelect;
