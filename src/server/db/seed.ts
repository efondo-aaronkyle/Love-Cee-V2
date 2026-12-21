import { existsSync } from "node:fs";
import bcrypt from "bcryptjs";
import { config as loadEnv } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  formatUtcToShopBusinessDate,
  shiftBusinessDate,
} from "../../lib/date-range";
import { prepareMysqlConnectionParams } from "../../lib/db-connection";
import {
  ALL_PERMISSIONS,
  PERMISSION_INFO,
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

const ROLE_DEFINITIONS: readonly {
  name: SystemRoleName;
  displayName: string;
  description: string;
  permissions: readonly PermissionKey[];
}[] = [
  {
    name: SYSTEM_ROLES.SUPERADMIN,
    displayName: "Super Admin",
    description:
      "Full access to all Love Cee pages, settings, staff accounts, and roles.",
    permissions: ALL_PERMISSIONS,
  },
  {
    name: SYSTEM_ROLES.ADMIN,
    displayName: "Store Admin",
    description:
      "Day-to-day store operations: POS sales, inventory updates, order voids, dashboard, and reports.",
    permissions: [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.PRODUCTS_CREATE,
      PERMISSIONS.PRODUCTS_UPDATE,
      PERMISSIONS.PRODUCTS_ADJUST_STOCK,
      PERMISSIONS.ORDERS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
      PERMISSIONS.ORDERS_VOID,
      PERMISSIONS.SCHEDULES_VIEW,
      PERMISSIONS.SCHEDULES_MANAGE,
      PERMISSIONS.EXPENSES_VIEW,
      PERMISSIONS.EXPENSES_MANAGE,
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.REPORTS_VIEW,
    ],
  },
];

interface SuperadminSeedConfig {
  fullName: string;
  username: string;
  email: string;
  password: string;
}

function hasAllSuperadminSeedEnv(): boolean {
  return Boolean(
    process.env.SEED_SUPERADMIN_FULL_NAME?.trim() &&
      process.env.SEED_SUPERADMIN_USERNAME?.trim() &&
      process.env.SEED_SUPERADMIN_EMAIL?.trim() &&
      process.env.SEED_SUPERADMIN_PASSWORD,
  );
}

/**
 * Reads initial Super Admin credentials exclusively from environment variables
 * so no real or fallback credentials ever exist in source control.
 */
function readSuperadminSeedFromEnv(): SuperadminSeedConfig {
  const fullName = process.env.SEED_SUPERADMIN_FULL_NAME?.trim() ?? "";
  const username =
    process.env.SEED_SUPERADMIN_USERNAME?.trim().toLowerCase() ?? "";
  const email = process.env.SEED_SUPERADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.SEED_SUPERADMIN_PASSWORD ?? "";

  const missing: string[] = [];
  if (!fullName) missing.push("SEED_SUPERADMIN_FULL_NAME");
  if (!username) missing.push("SEED_SUPERADMIN_USERNAME");
  if (!email) missing.push("SEED_SUPERADMIN_EMAIL");
  if (!password) missing.push("SEED_SUPERADMIN_PASSWORD");

  if (missing.length > 0) {
    throw new Error(
      `Missing required env var(s) for initial Super Admin bootstrap: ${missing.join(", ")}. Set them in .env.local or .env.`,
    );
  }

  if (password.length < 10) {
    throw new Error(
      "SEED_SUPERADMIN_PASSWORD must be at least 10 characters long.",
    );
  }

  return { fullName, username, email, password };
}

const SEED_CATEGORIES = [
  { name: "Cookies", slug: "cookies", skuPrefix: "CK", sortOrder: 1 },
  { name: "Cheesecakes", slug: "cheesecakes", skuPrefix: "CC", sortOrder: 2 },
  { name: "Puddings", slug: "puddings", skuPrefix: "PD", sortOrder: 3 },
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
    sku: "LC-PD-001",
    name: "Classic Banana Pudding",
    categorySlug: "puddings",
    description: "Creamy vanilla pudding layered with fresh bananas and vanilla wafers.",
    priceCents: 16000,
    stockQuantity: 15,
    lowStockThreshold: 6,
  },
  {
    sku: "LC-PD-002",
    name: "Biscoff Banana Pudding",
    categorySlug: "puddings",
    description: "Whipped vanilla pudding swirled with Biscoff cookie butter and crushed biscuits.",
    priceCents: 18500,
    stockQuantity: 12,
    lowStockThreshold: 5,
  },
] as const;

const SEED_COOKIE_BOXES = [
  {
    name: "Box of 6 — Mixed Flavors",
    description: "Pick any cookie flavors (up to 2 cookies per flavor).",
    capacity: 6,
    pricingMode: "fixed" as const,
    fixedPriceCents: 46000,
    discountCents: 0,
    maxPerFlavor: 2,
    sortOrder: 1,
  },
  {
    name: "Box of 6 — Custom / Single Flavor",
    description: "All one flavor or any custom mix — ₱10 off the total.",
    capacity: 6,
    pricingMode: "sum_minus_discount" as const,
    fixedPriceCents: 0,
    discountCents: 1000,
    maxPerFlavor: null,
    sortOrder: 2,
  },
  {
    name: "Box of 4 — Assorted",
    description: "Pick any 4 cookies in any flavor mix — ₱5 off the total.",
    capacity: 4,
    pricingMode: "sum_minus_discount" as const,
    fixedPriceCents: 0,
    discountCents: 500,
    maxPerFlavor: null,
    sortOrder: 3,
  },
  {
    name: "Box of 2 — Duo Box",
    description: "Pick any 2 cookies in a duo box.",
    capacity: 2,
    pricingMode: "sum_minus_discount" as const,
    fixedPriceCents: 0,
    discountCents: 0,
    maxPerFlavor: null,
    sortOrder: 4,
  },
] as const;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL must be set before running db:seed");
  }

  const { uri, ssl } = prepareMysqlConnectionParams(
    databaseUrl,
    process.env.DATABASE_SSL,
  );
  const connection = await mysql.createConnection({
    uri,
    ...(ssl ? { ssl } : {}),
    timezone: "Z",
  });

  const db = drizzle(connection, { schema, mode: "default" });

  try {
    console.log("Seeding Love Cee V2 database...");

    // 1. Seed permissions (idempotent upsert)
    for (const key of ALL_PERMISSIONS) {
      const meta = PERMISSION_INFO[key];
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

      // Re-sync system role permissions cleanly so least-privilege changes take effect on re-seed.
      await db
        .delete(schema.rolePermissions)
        .where(eq(schema.rolePermissions.roleId, roleRow.id));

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

    // 3. Seed ONLY the initial Super Admin account from .env (Store Admin & staff are created by Super Admin in the UI)
    const superadminRoleId = roleIdByName.get(SYSTEM_ROLES.SUPERADMIN);
    if (!superadminRoleId) {
      throw new Error("Missing superadmin role");
    }

    const [existingSuperadmin] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.roleId, superadminRoleId))
      .limit(1);

    let superadminUserId: number | null = existingSuperadmin?.id ?? null;

    if (!superadminUserId) {
      const superadminConfig = readSuperadminSeedFromEnv();
      const passwordHash = await bcrypt.hash(
        superadminConfig.password,
        BCRYPT_ROUNDS,
      );
      const [inserted] = await db
        .insert(schema.users)
        .values({
          roleId: superadminRoleId,
          fullName: superadminConfig.fullName,
          username: superadminConfig.username,
          email: superadminConfig.email,
          passwordHash,
          isActive: true,
        })
        .$returningId();

      superadminUserId = inserted.id;
    } else if (hasAllSuperadminSeedEnv()) {
      // Keep the seeded Super Admin synced with .env when bootstrap vars are provided.
      const superadminConfig = readSuperadminSeedFromEnv();
      const passwordHash = await bcrypt.hash(
        superadminConfig.password,
        BCRYPT_ROUNDS,
      );
      await db
        .update(schema.users)
        .set({
          fullName: superadminConfig.fullName,
          username: superadminConfig.username,
          email: superadminConfig.email,
          passwordHash,
          isActive: true,
        })
        .where(eq(schema.users.id, superadminUserId));
    }

    // 4. Seed categories
    const categoryIdBySlug = new Map<string, number>();

    for (const cat of SEED_CATEGORIES) {
      await db
        .insert(schema.categories)
        .values({
          name: cat.name,
          slug: cat.slug,
          skuPrefix: cat.skuPrefix,
          sortOrder: cat.sortOrder,
          isActive: true,
        })
        .onDuplicateKeyUpdate({
          set: {
            skuPrefix: cat.skuPrefix,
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

    // 5. Seed Love Cee signature menu items + initial inventory movements (only on first insert)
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
        note: "Initial Love Cee V2 catalog seed",
      });

      insertedProducts += 1;
    }

    // 6. Seed default Love Cee cookie box presets (idempotent by name)
    let insertedBoxes = 0;

    for (const box of SEED_COOKIE_BOXES) {
      const [existingBox] = await db
        .select({ id: schema.cookieBoxes.id })
        .from(schema.cookieBoxes)
        .where(eq(schema.cookieBoxes.name, box.name))
        .limit(1);

      if (existingBox) {
        continue;
      }

      await db.insert(schema.cookieBoxes).values({
        name: box.name,
        description: box.description,
        capacity: box.capacity,
        pricingMode: box.pricingMode,
        fixedPriceCents: box.fixedPriceCents,
        discountCents: box.discountCents,
        maxPerFlavor: box.maxPerFlavor,
        sortOrder: box.sortOrder,
        isActive: true,
      });

      insertedBoxes += 1;
    }

    // 7. Seed sample upcoming Love Cee schedules (only when schedules table is empty)
    let insertedSchedules = 0;
    const existingSchedules = await db
      .select({ id: schema.schedules.id })
      .from(schema.schedules)
      .limit(1);

    if (existingSchedules.length === 0) {
      const shopTz = process.env.SHOP_TIMEZONE || "Asia/Manila";
      const todayKey = formatUtcToShopBusinessDate(new Date(), shopTz);
      const tomorrowKey = shiftBusinessDate(todayKey, 1);
      const inThreeDaysKey = shiftBusinessDate(todayKey, 3);

      const sampleSchedules: schema.NewSchedule[] = [
        {
          title: "Afternoon Cookie Box Delivery — 3 Boxes of 6",
          eventType: "delivery",
          status: "upcoming",
          scheduledDate: todayKey,
          startTime: "15:00",
          endTime: "16:30",
          location: "Makati CBD — Lalamove / Rider Pickup",
          contactName: "Maria Santos",
          notes: "2 Mixed Flavors boxes + 1 Classic Box of 6 with gift notes.",
          remindBeforeHours: 24,
          createdById: superadminUserId,
        },
        {
          title: "Weekend Pop-Up Booth — Cookie Tasting",
          eventType: "booth",
          status: "upcoming",
          scheduledDate: tomorrowKey,
          startTime: "10:00",
          endTime: "19:00",
          location: "BGC High Street — Booth B12",
          contactName: "Events Coordinator",
          notes: "Bring 60 Classic, 40 Red Velvet, 40 S'mores, boxes, and thermal printer.",
          remindBeforeHours: 48,
          createdById: superadminUserId,
        },
        {
          title: "Fresh Batch Dough Prep & Restock",
          eventType: "prep",
          status: "upcoming",
          scheduledDate: inThreeDaysKey,
          startTime: "07:00",
          endTime: "10:00",
          location: "Love Cee Kitchen",
          contactName: null,
          notes: "Prep dough trays for Classic, Red Velvet, S'mores, and Biscoff flavors.",
          remindBeforeHours: 24,
          createdById: superadminUserId,
        },
      ];

      await db.insert(schema.schedules).values(sampleSchedules);
      insertedSchedules = sampleSchedules.length;
    }

    // 8. Seed sample Love Cee bakery expenses (only when expenses table is empty)
    let insertedExpenses = 0;
    const existingExpenses = await db
      .select({ id: schema.expenses.id })
      .from(schema.expenses)
      .limit(1);

    if (existingExpenses.length === 0) {
      const shopTz = process.env.SHOP_TIMEZONE || "Asia/Manila";
      const todayKey = formatUtcToShopBusinessDate(new Date(), shopTz);
      const twoDaysAgo = shiftBusinessDate(todayKey, -2);
      const fiveDaysAgo = shiftBusinessDate(todayKey, -5);

      const sampleExpenses: schema.NewExpense[] = [
        {
          title: "Butter, Dark Chocolate & Biscoff Spread Restock",
          category: "ingredients",
          paymentMethod: "gcash",
          amountCents: 245000, // ₱2,450.00
          expenseDate: todayKey,
          vendor: "All About Baking",
          notes: "Weekly baking batch ingredients for cookies and cheesecakes.",
          recordedById: superadminUserId,
        },
        {
          title: "Box of 6 Cookie Boxes (100 pcs) & Ribbon Roll",
          category: "packaging",
          paymentMethod: "gcash",
          amountCents: 118000, // ₱1,180.00
          expenseDate: twoDaysAgo,
          vendor: "Manila Packaging Supply",
          notes: "Kraft window boxes, wax liners, and Love Cee stickers.",
          recordedById: superadminUserId,
        },
        {
          title: "Customer Delivery Rider Top-Up",
          category: "delivery",
          paymentMethod: "cash",
          amountCents: 38000, // ₱380.00
          expenseDate: twoDaysAgo,
          vendor: "Lalamove",
          notes: "Same-day cookie box drop-offs.",
          recordedById: superadminUserId,
        },
        {
          title: "Weekend Pop-Up Booth Reservation Deposit",
          category: "booth_rent",
          paymentMethod: "bank_transfer",
          amountCents: 350000, // ₱3,500.00
          expenseDate: fiveDaysAgo,
          vendor: "BGC Weekend Market",
          notes: "Booth B12 slot fee with table and power outlet.",
          recordedById: superadminUserId,
        },
      ];

      await db.insert(schema.expenses).values(sampleExpenses);
      insertedExpenses = sampleExpenses.length;
    }

    console.log(
      `Seed complete: ${allPermissionRows.length} permissions, ${ROLE_DEFINITIONS.length} roles, ${SEED_CATEGORIES.length} categories, ${insertedProducts} newly added products, ${insertedBoxes} newly added cookie boxes, ${insertedSchedules} newly added schedules, ${insertedExpenses} newly added expenses.`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("Database seed failed:", error);
  process.exit(1);
});
