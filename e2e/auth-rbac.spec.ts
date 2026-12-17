import { expect, test } from "@playwright/test";
import { loginAs, logoutCurrentUser } from "./helpers/auth";

test.describe("Authentication & Granular RBAC", () => {
  test("redirects unauthenticated visitors from protected routes to /login", async ({
    page,
  }) => {
    await page.goto("/pos");
    await expect(page).toHaveURL(/\/login\?next=%2Fpos|\/login/);
    await expect(
      page.getByRole("heading", { name: /Staff Sign In/i }),
    ).toBeVisible();
  });

  test("rejects invalid login credentials with an accessible alert", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel(/Username or Email/i).fill("superadmin");
    await page.getByLabel(/^Password$/i).fill("WrongPassword!");
    await page.getByRole("button", { name: /Sign In to Counter/i }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: /Invalid/i }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("signs in as superadmin, shows all modules + live low-stock badge, and logs out cleanly", async ({
    page,
  }) => {
    await loginAs(page, "superadmin", "SuperAdmin123!");

    await expect(page).toHaveURL(/\/pos/);
    await expect(
      page.getByRole("heading", { name: /Point of Sale/i }),
    ).toBeVisible();

    // Verify all 7 navigation modules are accessible for superadmin
    const nav = page.getByRole("navigation", { name: /Main navigation/i });
    for (const label of [
      "Point of Sale",
      "Inventory",
      "Dashboard",
      "Reports",
      "Users",
      "Roles & Permissions",
      "Audit Logs",
    ]) {
      await expect(nav.getByRole("link", { name: label })).toBeVisible();
    }

    // Verify live Low-Stock Monitor shows Biscoff Cheesecake (seeded at 4/5)
    await page.getByRole("button", { name: /low stock alert/i }).click();
    await expect(page.getByText(/Low-Stock Monitor/i)).toBeVisible();
    await expect(page.getByText(/LC-CC-002 · Cheesecakes/i)).toBeVisible();

    await logoutCurrentUser(page);
  });

  test("enforces RBAC restrictions for Store Admin on Roles & Permissions", async ({
    page,
  }) => {
    await loginAs(page, "admin", "Admin123!");

    await page.goto("/roles");
    await expect(
      page.getByRole("heading", { name: /Roles & Permissions/i }),
    ).toBeVisible();

    // Admin has roles.view, NOT roles.create or roles.update
    await expect(
      page.getByRole("button", { name: /New Role/i }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Save Changes/i }),
    ).toHaveCount(0);

    await logoutCurrentUser(page);
  });
});
