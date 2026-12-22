import { relations } from "drizzle-orm";
import { auditLogs } from "./audit";
import {
  authChallenges,
  permissions,
  rolePermissions,
  roles,
  sessions,
  userMfaRecoveryCodes,
  userPasskeys,
  users,
} from "./auth";
import { categories, cookieBoxes, products } from "./catalog";
import { expenses } from "./expenses";
import { inventoryMovements, orderBoxes, orderItems, orders } from "./orders";
import { schedules } from "./schedules";

export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
  rolePermissions: many(rolePermissions),
}));

export const permissionsRelations = relations(permissions, ({ many }) => ({
  rolePermissions: many(rolePermissions),
}));

export const rolePermissionsRelations = relations(
  rolePermissions,
  ({ one }) => ({
    role: one(roles, {
      fields: [rolePermissions.roleId],
      references: [roles.id],
    }),
    permission: one(permissions, {
      fields: [rolePermissions.permissionId],
      references: [permissions.id],
    }),
  }),
);

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, {
    fields: [users.roleId],
    references: [roles.id],
  }),
  sessions: many(sessions),
  mfaRecoveryCodes: many(userMfaRecoveryCodes),
  passkeys: many(userPasskeys),
  authChallenges: many(authChallenges),
  orders: many(orders, { relationName: "cashierOrders" }),
  voidedOrders: many(orders, { relationName: "voidedOrders" }),
  inventoryMovements: many(inventoryMovements),
  schedules: many(schedules),
  expenses: many(expenses),
  auditLogs: many(auditLogs),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const userMfaRecoveryCodesRelations = relations(
  userMfaRecoveryCodes,
  ({ one }) => ({
    user: one(users, {
      fields: [userMfaRecoveryCodes.userId],
      references: [users.id],
    }),
  }),
);

export const userPasskeysRelations = relations(userPasskeys, ({ one }) => ({
  user: one(users, {
    fields: [userPasskeys.userId],
    references: [users.id],
  }),
}));

export const authChallengesRelations = relations(authChallenges, ({ one }) => ({
  user: one(users, {
    fields: [authChallenges.userId],
    references: [users.id],
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  orderItems: many(orderItems),
  inventoryMovements: many(inventoryMovements),
}));

export const cookieBoxesRelations = relations(cookieBoxes, ({ many }) => ({
  orderBoxes: many(orderBoxes),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  cashier: one(users, {
    fields: [orders.cashierId],
    references: [users.id],
    relationName: "cashierOrders",
  }),
  voidedBy: one(users, {
    fields: [orders.voidedById],
    references: [users.id],
    relationName: "voidedOrders",
  }),
  boxes: many(orderBoxes),
  items: many(orderItems),
  inventoryMovements: many(inventoryMovements),
}));

export const orderBoxesRelations = relations(orderBoxes, ({ one, many }) => ({
  order: one(orders, {
    fields: [orderBoxes.orderId],
    references: [orders.id],
  }),
  cookieBox: one(cookieBoxes, {
    fields: [orderBoxes.cookieBoxId],
    references: [cookieBoxes.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  orderBox: one(orderBoxes, {
    fields: [orderItems.orderBoxId],
    references: [orderBoxes.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const inventoryMovementsRelations = relations(
  inventoryMovements,
  ({ one }) => ({
    product: one(products, {
      fields: [inventoryMovements.productId],
      references: [products.id],
    }),
    order: one(orders, {
      fields: [inventoryMovements.orderId],
      references: [orders.id],
    }),
    actor: one(users, {
      fields: [inventoryMovements.actorId],
      references: [users.id],
    }),
  }),
);

export const schedulesRelations = relations(schedules, ({ one }) => ({
  createdBy: one(users, {
    fields: [schedules.createdById],
    references: [users.id],
  }),
  linkedOrder: one(orders, {
    fields: [schedules.linkedOrderId],
    references: [orders.id],
  }),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  recordedBy: one(users, {
    fields: [expenses.recordedById],
    references: [users.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));
