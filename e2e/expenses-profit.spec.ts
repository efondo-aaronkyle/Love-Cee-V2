import { expect, test } from "@playwright/test";
import { loginAsSuperadmin, logoutCurrentUser } from "./helpers/auth";

test.describe("Expenses & Net Profit Tracker", () => {
  test("logs an expense, edits it, reflects Net Profit in Reports, and removes the test expense cleanly", async ({
    page,
  }) => {
    await loginAsSuperadmin(page);

    const uniqueTitle = `E2E Cookie Packaging ${Date.now()}`;

    // 1. Navigate to Expenses & Profit
    await page.goto("/expenses");
    await expect(
      page.getByRole("heading", { name: /Expenses & Profit/i }),
    ).toBeVisible({ timeout: 15_000 });

    // Confirm KPI cards render
    await expect(page.getByText("Total Sales", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Total Expenses", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Net Profit", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Profit Margin", { exact: true }),
    ).toBeVisible();

    // 2. Add a new Packaging expense
    await page.getByRole("button", { name: /Add Expense/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: /Add Expense/i }),
    ).toBeVisible();

    await dialog.getByRole("radio", { name: /Packaging/i }).click();
    await dialog.getByLabel(/What did you pay for/i).fill(uniqueTitle);
    await dialog.getByLabel(/Amount \(PHP\)/i).fill("450.00");
    await dialog.getByRole("radio", { name: /GCash/i }).click();
    await dialog.getByLabel(/Supplier \/ Store/i).fill("E2E Box Shop");

    await dialog.getByRole("button", { name: /Add Expense/i }).click();

    // 3. Verify expense appears in the table
    const row = page.getByRole("row", { name: new RegExp(uniqueTitle) });
    await expect(row).toBeVisible({ timeout: 10_000 });
    await expect(row).toContainText("₱450.00");
    await expect(row).toContainText("Packaging");

    // 4. Edit the expense amount to ₱525.00
    await row.getByRole("button", { name: `Edit ${uniqueTitle}` }).click();
    const editDialog = page.getByRole("dialog");
    await editDialog.getByLabel(/Amount \(PHP\)/i).fill("525.00");
    await editDialog.getByRole("button", { name: /Save Changes/i }).click();
    await expect(row).toContainText("₱525.00", { timeout: 10_000 });

    // 5. Verify Sales Report also displays Total Expenses & Net Profit
    await page.goto("/reports");
    await expect(page.getByText("Total Expenses")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText("Net Profit")).toBeVisible();

    // 6. Clean up test expense
    await page.goto("/expenses");
    const cleanupRow = page.getByRole("row", { name: new RegExp(uniqueTitle) });
    await expect(cleanupRow).toBeVisible({ timeout: 10_000 });
    await cleanupRow
      .getByRole("button", { name: `Remove ${uniqueTitle}` })
      .click();
    await page.getByRole("button", { name: /Remove Expense/i }).click();
    await expect(cleanupRow).toBeHidden({ timeout: 10_000 });

    await logoutCurrentUser(page);
  });
});
