import { expect, type Page } from "@playwright/test";

export function getSuperadminCredentials(): {
  username: string;
  password: string;
} {
  const username = process.env.SEED_SUPERADMIN_USERNAME?.trim();
  const password = process.env.SEED_SUPERADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error(
      "SEED_SUPERADMIN_USERNAME and SEED_SUPERADMIN_PASSWORD must be set in .env.local or .env to run E2E tests.",
    );
  }

  return { username, password };
}

export async function loginAs(
  page: Page,
  identifier: string,
  password: string,
): Promise<void> {
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: /Welcome back/i }),
  ).toBeVisible();

  await page.getByLabel(/Username or Email/i).fill(identifier);
  await page.getByLabel(/^Password$/i).fill(password);
  await page.getByRole("button", { name: /^Sign In$/i }).click();

  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
}

export async function loginAsSuperadmin(page: Page): Promise<void> {
  const { username, password } = getSuperadminCredentials();
  await loginAs(page, username, password);
}

export async function logoutCurrentUser(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Staff account menu/i }).click();
  await page.getByRole("menuitem", { name: /Sign out/i }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
}
