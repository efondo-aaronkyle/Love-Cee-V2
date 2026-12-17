import { expect, test } from "@playwright/test";
import { loginAs, logoutCurrentUser } from "./helpers/auth";

test.describe("POS Checkout -> Inventory -> Order History -> Void -> Audit Logs", () => {
  test("completes counter checkout, deducts stock, renders receipt, voids order to restore stock, and logs audit events", async ({
    page,
  }) => {
    await loginAs(page, "superadmin", "SuperAdmin123!");

    // 1. Add 2x Classic Cookie + 1x Red Velvet Cookie on POS counter grid
    await page.goto("/pos");
    const menuRegion = page.getByRole("region", { name: /Cookie shop menu/i });
    const classicBtn = menuRegion.getByRole("button", {
      name: /Classic Cookie/i,
    });
    const redVelvetBtn = menuRegion.getByRole("button", {
      name: /Red Velvet Cookie/i,
    });
    await expect(classicBtn).toBeVisible();

    await classicBtn.click();
    await classicBtn.click();
    await redVelvetBtn.click();

    // 2. Open Checkout Dialog, pay ₱500 cash for ₱385 order -> expect ₱115.00 change
    await page.getByRole("button", { name: /Checkout/i }).click();
    await expect(
      page.getByRole("heading", { name: /Complete Counter Checkout/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /500\.00/ }).click();
    await expect(page.getByText(/115\.00/)).toBeVisible();

    await page.getByRole("button", { name: /Confirm Payment/i }).click();

    // 3. Receipt modal renders with LC-YYYYMMDD-... receipt number & line items
    await expect(
      page.getByRole("heading", { name: /Order Receipt/i }),
    ).toBeVisible({ timeout: 15_000 });

    const receiptLocator = page.getByText(/^LC-\d{8}-\d{4}$/);
    await expect(receiptLocator).toBeVisible();
    const receiptNumber = (await receiptLocator.textContent())?.trim() ?? "";
    expect(receiptNumber).toMatch(/^LC-\d{8}-\d{4}$/);

    await page.getByRole("button", { name: /New Order/i }).click();

    // 4. Verify Classic Cookie stock deducted in Inventory (32 -> 30)
    await page.goto("/inventory");
    const classicRow = page.getByRole("row", { name: /LC-CK-001/i });
    await expect(classicRow).toContainText("30 / 10");

    // 5. Verify order appears in Dashboard Order History, then Void it to restore stock
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: /Sales Dashboard/i }),
    ).toBeVisible();

    const orderRow = page.getByRole("row", { name: new RegExp(receiptNumber) });
    await expect(orderRow).toBeVisible({ timeout: 10_000 });

    await orderRow.getByRole("button", { name: /Void/i }).click();
    await page
      .getByLabel(/Reason for Voiding/i)
      .fill("Playwright E2E verification cleanup");
    await page
      .getByRole("button", { name: /Void Order & Restore Stock/i })
      .click();

    await expect(orderRow).toContainText(/Voided/i, { timeout: 10_000 });

    // 6. Confirm Classic Cookie stock was cleanly restored to 32 / 10
    await page.goto("/inventory");
    await expect(
      page.getByRole("row", { name: /LC-CK-001/i }),
    ).toContainText("32 / 10");

    // 7. Verify both checkout and void entries exist in Audit Logs
    await page.goto("/audit-logs");
    await expect(
      page.getByRole("heading", { name: /Audit Logs/i }),
    ).toBeVisible();
    await expect(
      page.getByText(new RegExp(`Voided order ${receiptNumber}`)),
    ).toBeVisible();
    await expect(
      page.getByText(new RegExp(`Completed POS order ${receiptNumber}`)),
    ).toBeVisible();

    await logoutCurrentUser(page);
  });

  test("prevents adding more units than available stock on POS counter", async ({
    page,
  }) => {
    await loginAs(page, "superadmin", "SuperAdmin123!");
    await page.goto("/pos");

    // Biscoff Cheesecake is seeded with 4 units in stock
    const menuRegion = page.getByRole("region", { name: /Cookie shop menu/i });
    const biscoffBtn = menuRegion.getByRole("button", {
      name: /Biscoff Cheesecake/i,
    });
    await expect(biscoffBtn).toBeVisible();

    for (let i = 0; i < 5; i += 1) {
      await biscoffBtn.click();
    }

    // Cart quantity clamps at 4 and displays Max (4)
    await expect(biscoffBtn).toContainText(/Max \(4\)/i);

    await logoutCurrentUser(page);
  });
});
