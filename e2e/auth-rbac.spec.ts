import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  loginAs,
  loginAsSuperadmin,
  logoutCurrentUser,
} from "./helpers/auth";

test.describe("Authentication & Granular RBAC", () => {
  test("redirects unauthenticated visitors from protected routes to /login", async ({
    page,
  }) => {
    await page.goto("/pos");
    await expect(page).toHaveURL(/\/login\?next=%2Fpos|\/login/);
    await expect(
      page.getByRole("heading", { name: /Welcome back/i }),
    ).toBeVisible();
  });

  test("rejects invalid login credentials with an accessible alert", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/Username or Email/i).fill("nonexistent_staff");
    await page.getByLabel(/^Password$/i).fill("Invalid-Pass-999!");
    await page.getByRole("button", { name: /^Sign In$/i }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: /Invalid/i }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("signs in as superadmin, lands on Dashboard, shows all modules + notifications, and logs out cleanly", async ({
    page,
  }) => {
    await loginAsSuperadmin(page);

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByRole("heading", { name: /Sales Dashboard/i }),
    ).toBeVisible();

    // Verify all 9 navigation modules are accessible for superadmin
    const nav = page.getByRole("navigation", { name: /Main navigation/i });
    for (const label of [
      "Dashboard",
      "Expenses",
      "Reports",
      "Point of Sale",
      "Inventory",
      "Schedules",
      "Users",
      "Roles & Permissions",
      "Audit Logs",
    ]) {
      await expect(nav.getByRole("link", { name: label })).toBeVisible();
    }

    // Verify header Notification Center popover opens cleanly
    await page
      .getByRole("button", { name: /notifications/i })
      .click();
    await expect(page.getByText(/^Notifications$/i)).toBeVisible();

    await logoutCurrentUser(page);
  });

  test("superadmin creates a Store Admin with least-privilege permissions and verifies RBAC isolation", async ({
    page,
  }) => {
    const suffix = randomBytes(3).toString("hex");
    const adminName = `E2E Store Admin ${suffix}`;
    const adminUsername = `e2e.admin.${suffix}`;
    const adminEmail = `e2e.admin.${suffix}@example.test`;
    const adminPassword = `E2e!${randomBytes(8).toString("hex")}`;

    // 1. Super Admin creates a Store Admin using the pre-seeded Store Admin role
    await loginAsSuperadmin(page);
    await page.goto("/users");

    await page.getByRole("button", { name: /Add Staff/i }).click();
    await page.getByLabel(/Full Name/i).fill(adminName);
    await page.getByLabel(/^Username$/i).fill(adminUsername);
    await page.getByLabel(/Assigned Role/i).click();
    await page.getByRole("option", { name: /Store Admin/i }).click();
    await page.getByLabel(/Email Address/i).fill(adminEmail);
    await page.getByLabel(/^Password$/i).fill(adminPassword);
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(
      page.getByRole("row", { name: new RegExp(adminUsername) }),
    ).toBeVisible({ timeout: 10_000 });

    await logoutCurrentUser(page);

    // 2. Store Admin signs in: lands on Dashboard, operational modules visible, admin/governance modules restricted
    await loginAs(page, adminUsername, adminPassword);
    await expect(page).toHaveURL(/\/dashboard/);

    const nav = page.getByRole("navigation", { name: /Main navigation/i });
    for (const allowed of [
      "Dashboard",
      "Expenses",
      "Reports",
      "Point of Sale",
      "Inventory",
      "Schedules",
    ]) {
      await expect(nav.getByRole("link", { name: allowed })).toBeVisible();
    }
    for (const denied of ["Users", "Roles & Permissions", "Audit Logs"]) {
      await expect(nav.getByRole("link", { name: denied })).toHaveCount(0);
    }

    for (const restrictedPath of ["/users", "/roles", "/audit-logs"]) {
      await page.goto(restrictedPath);
      await expect(page.getByText(/Access Restricted/i)).toBeVisible();
    }

    await logoutCurrentUser(page);

    // 3. Super Admin deactivates the temporary Store Admin account
    await loginAsSuperadmin(page);
    await page.goto("/users");
    const adminRow = page.getByRole("row", { name: new RegExp(adminUsername) });
    await expect(adminRow).toBeVisible();
    await adminRow
      .getByRole("button", { name: new RegExp(`Deactivate ${adminName}`) })
      .click();
    await page.getByRole("button", { name: /Deactivate Account/i }).click();
    await expect(adminRow).toContainText(/Inactive/i, { timeout: 10_000 });

    await logoutCurrentUser(page);
  });
});
