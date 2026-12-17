import { expect, test } from "@playwright/test";

test.describe("Love.cee V2 bootstrap", () => {
  test("renders the branded Love.cee workspace entry page", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Love\.cee/i }),
    ).toBeVisible();
  });
});
