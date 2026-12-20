import { expect, test } from "@playwright/test";
import { loginAsSuperadmin, logoutCurrentUser } from "./helpers/auth";

test.describe("Schedules Page & Smart Notification Center", () => {
  test("creates a delivery schedule, verifies it appears in the Notification Center bell, marks it done, and removes it cleanly", async ({
    page,
  }) => {
    await loginAsSuperadmin(page);

    const uniqueTitle = `E2E Cookie Delivery ${Date.now()}`;

    // 1. Navigate to Schedules via sidebar
    await page.goto("/schedules");
    await expect(
      page.getByRole("heading", { name: /^Schedules$/i }),
    ).toBeVisible({ timeout: 15_000 });

    // 2. Add a new delivery scheduled for today
    await page.getByRole("button", { name: /Add Schedule/i }).click();
    await expect(
      page.getByRole("heading", { name: /Add Schedule/i }),
    ).toBeVisible();

    await page.getByLabel(/^Event Name$/i).fill(uniqueTitle);
    await page.getByLabel(/Place \/ Address/i).fill("Makati Test Dropoff");
    await page.getByLabel(/Customer \/ Contact/i).fill("E2E Customer");
    await page.getByLabel(/Notes/i).fill("2 Boxes of 6 Mixed Flavors");

    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Add Schedule/i })
      .click();

    // 3. Verify the newly scheduled delivery appears in the agenda list
    const agendaRegion = page.getByRole("region", {
      name: /Scheduled events/i,
    });
    const card = agendaRegion
      .getByRole("listitem")
      .filter({ hasText: uniqueTitle });
    await expect(card).toBeVisible({ timeout: 10_000 });
    await expect(card).toContainText("Makati Test Dropoff");

    // 4. Open header Notification Center and verify all 3 tabs (Upcoming, Stock, Today)
    await page.getByRole("button", { name: /notifications/i }).click();
    await expect(page.getByText("Notifications")).toBeVisible();
    await expect(
      page.getByRole("link", { name: new RegExp(uniqueTitle) }),
    ).toBeVisible({
      timeout: 10_000,
    });

    await page.getByRole("tab", { name: /^Stock/i }).click();
    await page.getByRole("tab", { name: /^Today/i }).click();
    await expect(page.getByText("Today's Summary")).toBeVisible();

    // Close popover
    await page.keyboard.press("Escape");

    // 5. Mark schedule Done (via confirm dialog), then switch to Completed and remove it cleanly
    await card
      .getByRole("button", { name: new RegExp(`Mark ${uniqueTitle} as done`) })
      .click();
    await page.getByRole("button", { name: /Mark as Done/i }).click();
    await expect(card).toBeHidden({ timeout: 10_000 });

    await page
      .getByRole("combobox", { name: /Filter schedules by status/i })
      .click();
    await page.getByRole("option", { name: "Completed" }).click();

    const completedCard = agendaRegion
      .getByRole("listitem")
      .filter({ hasText: uniqueTitle });
    await expect(completedCard).toBeVisible({ timeout: 10_000 });

    await completedCard
      .getByRole("button", { name: new RegExp(`Remove ${uniqueTitle}`) })
      .click();
    await page.getByRole("button", { name: /Remove Schedule/i }).click();
    await expect(completedCard).toBeHidden({ timeout: 10_000 });

    await logoutCurrentUser(page);
  });
});
