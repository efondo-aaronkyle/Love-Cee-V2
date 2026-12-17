import { expect, test } from "@playwright/test";

test.describe("Love.cee V2 authentication entry", () => {
  test("redirects unauthenticated visitors to the branded staff login page", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByRole("heading", { name: /Staff Sign In/i }),
    ).toBeVisible();
    await expect(page.getByLabel(/Username or Email/i)).toBeVisible();
    await expect(page.getByLabel(/^Password$/i)).toBeVisible();
  });
});
