import { expect, type Page } from "@playwright/test";

export async function loginAs(
  page: Page,
  identifier: string,
  password: string,
): Promise<void> {
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: /Staff Sign In/i }),
  ).toBeVisible();

  await page.getByLabel(/Username or Email/i).fill(identifier);
  await page.getByLabel(/^Password$/i).fill(password);
  await page.getByRole("button", { name: /Sign In to Counter/i }).click();

  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
}

export async function logoutCurrentUser(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Staff account menu/i }).click();
  await page.getByRole("menuitem", { name: /Sign out/i }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
}
