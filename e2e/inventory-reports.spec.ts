import { expect, test } from "@playwright/test";
import { loginAs, logoutCurrentUser } from "./helpers/auth";

test.describe("Inventory CRUD, Live Stock Alerts & Reports", () => {
  test("creates a low-stock product, updates header alert badge, restocks, and archives cleanly", async ({
    page,
  }) => {
    await loginAs(page, "superadmin", "SuperAdmin123!");
    await page.goto("/inventory");

    const uniqueSuffix = String(Date.now()).slice(-5);
    const sku = `LC-E2E-${uniqueSuffix}`;
    const name = `E2E Cookie ${uniqueSuffix}`;

    // 1. Add low-stock product (stock 2, threshold 5)
    await page.getByRole("button", { name: /Add Product/i }).click();
    await page.getByLabel(/^SKU$/i).fill(sku);
    await page.getByLabel(/Product Name/i).fill(name);
    await page.getByLabel(/Price \(PHP\)/i).fill("155.00");
    await page.getByLabel(/Initial Stock/i).fill("2");
    await page.getByLabel(/Low-Stock Alert/i).fill("5");
    await page.getByRole("button", { name: /Create Product/i }).click();

    // Filter to the new product (also verifies search bar)
    await page.getByLabel(/Search inventory products/i).fill(sku);
    const row = page.getByRole("row", { name: new RegExp(sku) });
    await expect(row).toBeVisible({ timeout: 10_000 });
    await expect(row).toContainText(/Low Stock/i);

    // 2. Header Stock Alerts badge increments to at least 2
    await expect(
      page.getByRole("button", { name: /2 low stock alerts/i }),
    ).toBeVisible({ timeout: 10_000 });

    // 3. Restock +10 -> flips to In Stock (12 / 5)
    await row
      .getByRole("button", { name: new RegExp(`Adjust stock for ${name}`) })
      .click();
    await page
      .getByLabel(/Reason \/ Movement Note/i)
      .fill("Playwright restock test");
    await page.getByRole("button", { name: /Apply Stock Change/i }).click();

    await expect(row).toContainText("12 / 5", { timeout: 10_000 });
    await expect(row).toContainText(/In Stock/i);

    // 4. Soft-archive the temporary product so active menu stays clean
    await row.getByRole("button", { name: new RegExp(`Archive ${name}`) }).click();
    await page.getByRole("button", { name: /Archive Product/i }).click();
    await expect(row).toHaveCount(0, { timeout: 10_000 });

    await logoutCurrentUser(page);
  });

  test("renders Sales, Product Performance, and Inventory Valuation reports cleanly", async ({
    page,
  }) => {
    await loginAs(page, "superadmin", "SuperAdmin123!");
    await page.goto("/reports");

    await expect(
      page.getByRole("heading", { name: /^Reports$/i }),
    ).toBeVisible();
    await expect(page.getByText(/Daily Revenue Breakdown/i)).toBeVisible();

    await page.getByRole("tab", { name: /Product Performance/i }).click();
    await expect(page.getByText(/Item Gross Revenue/i)).toBeVisible();

    await page.getByRole("tab", { name: /Inventory Valuation/i }).click();
    await expect(page.getByText(/Total Retail Valuation/i)).toBeVisible();
    await expect(
      page.getByRole("row", { name: /Classic Cookie/i }),
    ).toBeVisible();

    await logoutCurrentUser(page);
  });
});
