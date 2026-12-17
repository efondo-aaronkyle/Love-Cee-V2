import { existsSync } from "node:fs";
import bcrypt from "bcryptjs";
import { config as loadEnv } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  SYSTEM_ROLES,
  type PermissionKey,
  type SystemRoleName,
} from "../../lib/permissions";
import * as schema from "./schema";

if (existsSync(".env.local")) {
  loadEnv({ path: ".env.local" });
}
if (existsSync(".env")) {
  loadEnv({ path: ".env" });
}

const BCRYPT_ROUNDS = 12;

const PERMISSION_METADATA: Record<
  PermissionKey,
  { module: string; description: string }
> = {
  [PERMISSIONS.PRODUCTS_VIEW]: {
    module: "products",
    description: "View product catalog and stock levels",
  },
  [PERMISSIONS.PRODUCTS_CREATE]: {
    module: "products",
    description: "Create new bakery products",
  },
  [PERMISSIONS.PRODUCTS_UPDATE]: {
    module: "products",
    description: "Edit product details, pricing, and thresholds",
  },
  [PERMISSIONS.PRODUCTS_DELETE]: {
    module: "products",
    description: "Archive or deactivate products",
  },
  [PERMISSIONS.PRODUCTS_ADJUST_STOCK]: {
    module: "products",
    description: "Record stock restocks and inventory adjustments",
  },
  [PERMISSIONS.ORDERS_VIEW]: {
    module: "orders",
    description: "View order history and printable receipts",
  },
  [PERMISSIONS.ORDERS_CREATE]: {
    module: "orders",
    description: "Process POS counter orders and deduct stock",
  },
  [PERMISSIONS.ORDERS_VOID]: {
    module: "orders",
    description: "Void completed orders and restore stock",
  },
  [PERMISSIONS.DASHBOARD_VIEW]: {
    module: "dashboard",
    description: "View sales KPIs and trend dashboard",
  },
  [PERMISSIONS.REPORTS_VIEW]: {
    module: "reports",
    description: "View and export sales, product, and inventory reports",
  },
  [PERMISSIONS.AUDIT_LOGS_VIEW]: {
    module: "audit_logs",
    description: "Inspect immutable system audit logs",
  },
  [PERMISSIONS.USERS_VIEW]: {
    module: "users",
    description: "View staff accounts",
  },
  [PERMISSIONS.USERS_CREATE]: {
    module: "users",
    description: "Create new staff accounts",
  },
  [PERMISSIONS.USERS_UPDATE]: {
    module: "users",
    description: "Update staff accounts and role assignments",
  },
  [PERMISSIONS.USERS_DELETE]: {
    module: "users",
    description: "Deactivate staff accounts",
  },
  [PERMISSIONS.ROLES_VIEW]: {
    module: "roles",
    description: "View roles and permission mappings",
  },
  [PERMISSIONS.ROLES_CREATE]: {
    module: "roles",
    description: "Create custom staff roles",
  },
  [PERMISSIONS.ROLES_UPDATE]: {
    module: "roles",
    description: "Modify role permissions",
  },
  [PERMISSIONS.ROLES_DELETE]: {
    module: "roles",
    description: "Delete non-system roles",
  },
};

const ROLE_DEFINITIONS: readonly {
  name: SystemRoleName;
  displayName: string;
  description: string;
  permissions: readonly PermissionKey[];
}[] = [
  {
    name: SYSTEM_ROLES.SUPERADMIN,
    displayName: "Super Admin",
    description: "Unrestricted ownership across all Love.cee modules and roles",
    permissions: ALL_PERMISSIONS,
  },
  {
    name: SYSTEM_ROLES.ADMIN,
    displayName: "Store Admin",
    description:
      "Full store operations, inventory, analytics, reports, audit logs, and staff management",
    permissions: [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.PRODUCTS_CREATE,
      PERMISSIONS.PRODUCTS_UPDATE,
      PERMISSIONS.PRODUCTS_DELETE,
      PERMISSIONS.PRODUCTS_ADJUST_STOCK,
      PERMISSIONS.ORDERS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
      PERMISSIONS.ORDERS_VOID,
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.REPORTS_VIEW,
      PERMISSIONS.AUDIT_LOGS_VIEW,
      PERMISSIONS.USERS_VIEW,
      PERMISSIONS.USERS_CREATE,
      PERMISSIONS.USERS_UPDATE,
      PERMISSIONS.ROLES_VIEW,
    ],
  },
  {
    name: SYSTEM_ROLES.CASHIER,
    displayName: "Cashier",
    description: "Counter POS checkout, receipts, and order lookup",
    permissions: [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.ORDERS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
    ],
  },
  {
    name: SYSTEM_ROLES.INVENTORY_CLERK,
    displayName: "Inventory Clerk",
    description: "Product catalog maintenance, stock restocks, and stock reports",
    permissions: [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.PRODUCTS_CREATE,
      PERMISSIONS.PRODUCTS_UPDATE,
      PERMISSIONS.PRODUCTS_ADJUST_STOCK,
      PERMISSIONS.REPORTS_VIEW,
    ],
  },
];

const SEED_USERS: readonly {
  username: string;
  email: string;
  fullName: string;
  password: string;
  roleName: SystemRoleName;
}[] = [
  {
    username: "superadmin",
    email: "superadmin@lovecee.local",
    fullName: "Love.cee Owner",
    password: process.env.SEED_SUPERADMIN_PASSWORD ?? "SuperAdmin123!",
    roleName: SYSTEM_ROLES.SUPERADMIN,
  },
  {
    username: "admin",
    email: "admin@lovecee.local",
    fullName: "Love.cee Store Manager",
    password: process.env.SEED_ADMIN_PASSWORD ?? "Admin123!",
    roleName: SYSTEM_ROLES.ADMIN,
  },
];

const SEED_CATEGORIES = [
  { name: "Cookies", slug: "cookies", sortOrder: 1 },
  { name: "Cheesecakes", slug: "cheesecakes", sortOrder: 2 },
  { name: "Pastries", slug: "pastries", sortOrder: 3 },
  { name: "Beverages", slug: "beverages", sortOrder: 4 },
] as const;

const SEED_PRODUCTS = [
  {
    sku: "LC-CK-001",
    name: "Classic Cookie",
    categorySlug: "cookies",
    description: "Signature brown-butter sea salt chocolate chip cookie.",
    priceCents: 12000,
    stockQuantity: 32,
    lowStockThreshold: 10,
  },
  {
    sku: "LC-CK-002",
    name: "Red Velvet Cookie",
    categorySlug: "cookies",
    description: "Velvety cocoa cookie filled with chilled cream cheese.",
    priceCents: 14500,
    stockQuantity: 24,
    lowStockThreshold: 10,
  },
  {
    sku: "LC-CK-003",
    name: "S'mores Cookie",
    categorySlug: "cookies",
    description: "Toasted marshmallow, graham crumble, and milk chocolate chunks.",
    priceCents: 14000,
    stockQuantity: 20,
    lowStockThreshold: 8,
  },
  {
    sku: "LC-CK-004",
    name: "Double Chocolate Cookie",
    categorySlug: "cookies",
    description: "Dark couverture dough packed with semi-sweet chocolate chips.",
    priceCents: 13500,
    stockQuantity: 18,
    lowStockThreshold: 8,
  },
  {
    sku: "LC-CK-005",
    name: "Matcha White Choc Cookie",
    categorySlug: "cookies",
    description: "Ceremonial Uji matcha cookie balanced with caramelized white chocolate.",
    priceCents: 15000,
    stockQuantity: 14,
    lowStockThreshold: 6,
  },
  {
    sku: "LC-CC-001",
    name: "Classic Basque Cheesecake",
    categorySlug: "cheesecakes",
    description: "Caramelized top with a creamy vanilla-bean center (slice).",
    priceCents: 19500,
    stockQuantity: 12,
    lowStockThreshold: 5,
  },
  {
    sku: "LC-CC-002",
    name: "Biscoff Cheesecake",
    categorySlug: "cheesecakes",
    description: "Speculoos cookie butter swirl over spiced biscuit crust (slice).",
    priceCents: 21500,
    stockQuantity: 4,
    lowStockThreshold: 5,
  },
  {
    sku: "LC-CC-003",
    name: "Blueberry Cheesecake",
    categorySlug: "cheesecakes",
    description: "Velvet baked cheesecake topped with house blueberry compote (slice).",
    priceCents: 21000,
    stockQuantity: 10,
    lowStockThreshold: 5,
  },
  {
    sku: "LC-PS-001",
    name: "Caramel Brioche Roll",
    categorySlug: "pastries",
    description: "Soft cinnamon brioche glazed with toasted caramel icing.",
    priceCents: 13000,
    stockQuantity: 15,
    lowStockThreshold: 6,
  },
  {
    sku: "LC-BV-001",
    name: "Iced Spanish Latte",
    categorySlug: "beverages",
    description: "Double-shot espresso layered with condensed and fresh milk.",
    priceCents: 14500,
    stockQuantity: 30,
    lowStockThreshold: 8,
  },
] as const;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL must be set before running db:seed");
  }

  const connection = await mysql.createConnection({
    uri: databaseUrl,
    timezone: "Z",
  });

  const db = drizzle(connection, { schema, mode: "default" });

  try {
    console.log("Seeding Love.cee V2 database...");

    // 1. Seed permissions (idempotent upsert)
    for (const key of ALL_PERMISSIONS) {
      const meta = PERMISSION_METADATA[key];
      await db
        .insert(schema.permissions)
        .values({
          key,
          module: meta.module,
          description: meta.description,
        })
        .onDuplicateKeyUpdate({
          set: {
            module: meta.module,
            description: meta.description,
          },
        });
    }

    const allPermissionRows = await db.select().from(schema.permissions);
    const permissionIdByKey = new Map<string, number>(
      allPermissionRows.map((row) => [row.key, row.id]),
    );

    // 2. Seed roles and role-permission mappings
    const roleIdByName = new Map<string, number>();

    for (const roleDef of ROLE_DEFINITIONS) {
      await db
        .insert(schema.roles)
        .values({
          name: roleDef.name,
          displayName: roleDef.displayName,
          description: roleDef.description,
          isSystem: true,
        })
        .onDuplicateKeyUpdate({
          set: {
            displayName: roleDef.displayName,
            description: roleDef.description,
            isSystem: true,
          },
        });

      const [roleRow] = await db
        .select()
        .from(schema.roles)
        .where(eq(schema.roles.name, roleDef.name))
        .limit(1);

      if (!roleRow) {
        throw new Error(`Failed to resolve seeded role: ${roleDef.name}`);
      }

      roleIdByName.set(roleDef.name, roleRow.id);

      for (const permKey of roleDef.permissions) {
        const permissionId = permissionIdByKey.get(permKey);
        if (!permissionId) continue;

        await db
          .insert(schema.rolePermissions)
          .values({
            roleId: roleRow.id,
            permissionId,
          })
          .onDuplicateKeyUpdate({
            set: {
              roleId: roleRow.id,
            },
          });
      }
    }

    // 3. Seed default users (skip password overwrite if user already exists)
    let superadminUserId: number | null = null;

    for (const userDef of SEED_USERS) {
      const roleId = roleIdByName.get(userDef.roleName);
      if (!roleId) {
        throw new Error(`Missing role for user ${userDef.username}`);
      }

      const [existing] = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.username, userDef.username))
        .limit(1);

      if (existing) {
        if (userDef.roleName === SYSTEM_ROLES.SUPERADMIN) {
          superadminUserId = existing.id;
        }
        continue;
      }

      const passwordHash = await bcrypt.hash(userDef.password, BCRYPT_ROUNDS);
      const [inserted] = await db
        .insert(schema.users)
        .values({
          roleId,
          fullName: userDef.fullName,
          username: userDef.username,
          email: userDef.email,
          passwordHash,
          isActive: true,
        })
        .$returningId();

      if (userDef.roleName === SYSTEM_ROLES.SUPERADMIN) {
        superadminUserId = inserted.id;
      }
    }

    // 4. Seed categories
    const categoryIdBySlug = new Map<string, number>();

    for (const cat of SEED_CATEGORIES) {
      await db
        .insert(schema.categories)
        .values({
          name: cat.name,
          slug: cat.slug,
          sortOrder: cat.sortOrder,
          isActive: true,
        })
        .onDuplicateKeyUpdate({
          set: {
            name: cat.name,
            sortOrder: cat.sortOrder,
          },
        });

      const [row] = await db
        .select()
        .from(schema.categories)
        .where(eq(schema.categories.slug, cat.slug))
        .limit(1);

      if (row) {
        categoryIdBySlug.set(cat.slug, row.id);
      }
    }

    // 5. Seed Love.cee signature menu items + initial inventory movements (only on first insert)
    let insertedProducts = 0;

    for (const prod of SEED_PRODUCTS) {
      const categoryId = categoryIdBySlug.get(prod.categorySlug);
      if (!categoryId) {
        throw new Error(`Missing category ${prod.categorySlug}`);
      }

      const [existing] = await db
        .select({ id: schema.products.id })
        .from(schema.products)
        .where(eq(schema.products.sku, prod.sku))
        .limit(1);

      if (existing) {
        continue;
      }

      const [inserted] = await db
        .insert(schema.products)
        .values({
          categoryId,
          sku: prod.sku,
          name: prod.name,
          description: prod.description,
          priceCents: prod.priceCents,
          stockQuantity: prod.stockQuantity,
          lowStockThreshold: prod.lowStockThreshold,
          isActive: true,
        })
        .$returningId();

      await db.insert(schema.inventoryMovements).values({
        productId: inserted.id,
        actorId: superadminUserId,
        type: "initial",
        quantityDelta: prod.stockQuantity,
        stockBefore: 0,
        stockAfter: prod.stockQuantity,
        note: "Initial Love.cee V2 catalog seed",
      });

      insertedProducts += 1;
    }

    console.log(
      `Seed complete: ${allPermissionRows.length} permissions, ${ROLE_DEFINITIONS.length} roles, ${SEED_CATEGORIES.length} categories, ${insertedProducts} newly added products.`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Database seed failed:", error);
  process.exit(1);
});
