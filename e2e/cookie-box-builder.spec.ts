import { expect, test } from "@playwright/test";
import { loginAsSuperadmin, logoutCurrentUser } from "./helpers/auth";

test.describe("Cookie Box Builder -> Checkout -> Receipt -> Void Stock Restore", () => {
  test("manages cookie boxes in Inventory, builds a mixed Box of 6 on POS, checks out, prints flavors on receipt, and restores flavor stock on void", async ({
    page,
  }) => {
    await loginAsSuperadmin(page);

    // Ensure Classic, Red Velvet, and S'mores cookies have enough stock for the test
    const productsRes = await page.request.get("/api/products?status=active");
    expect(productsRes.ok()).toBe(true);
    const productsJson = (await productsRes.json()) as {
      ok: boolean;
      data: { items: { id: number; sku: string; stockQuantity: number }[] };
    };
    for (const sku of ["LC-CK-001", "LC-CK-002", "LC-CK-003"]) {
      const prod = productsJson.data.items.find((p) => p.sku === sku);
      if (prod && prod.stockQuantity < 6) {
        const restockRes = await page.request.post(
          `/api/products/${prod.id}/stock`,
          {
            data: {
              mode: "restock",
              quantity: 20 - prod.stockQuantity,
              note: "Restock cookies for Cookie Box Builder test",
            },
          },
        );
        expect(restockRes.ok()).toBe(true);
      }
    }

    // 1. Record Classic Cookie starting stock in Inventory before building a box
    await page.goto("/inventory");
    const classicRowBefore = page.getByRole("row", { name: /LC-CK-001/i });
    await expect(classicRowBefore).toBeVisible({ timeout: 15_000 });
    const classicBeforeText = (await classicRowBefore.textContent()) ?? "";
    const stockMatchBefore = classicBeforeText.match(/(\d+)\s*\/\s*\d+/);
    const startingClassicStock = stockMatchBefore
      ? Number(stockMatchBefore[1])
      : 0;
    expect(startingClassicStock).toBeGreaterThanOrEqual(2);

    // 2. Build a Mixed Box of 6 on POS (2 Classic + 2 Red Velvet + 2 S'mores)
    await page.goto("/pos");
    const buildBoxBtn = page.getByRole("button", {
      name: /Build Cookie Box/i,
    });
    await expect(buildBoxBtn).toBeVisible({ timeout: 15_000 });
    await buildBoxBtn.click();

    await expect(
      page.getByRole("heading", { name: /Build Cookie Box/i }),
    ).toBeVisible();

    // Select "Box of 6 — Mixed Flavors" (Fixed ₱460.00, Max 2 per flavor)
    await page
      .getByRole("radio", { name: /Box of 6 — Mixed Flavors/i })
      .click();

    const addClassic = page.getByRole("button", {
      name: /Add one Classic Cookie/i,
    });
    const addRedVelvet = page.getByRole("button", {
      name: /Add one Red Velvet Cookie/i,
    });
    const addSmores = page.getByRole("button", {
      name: /Add one S'mores Cookie/i,
    });

    await addClassic.click();
    await addClassic.click();
    // Third click must be blocked by max 2 per flavor rule
    await expect(addClassic).toBeDisabled();

    await addRedVelvet.click();
    await addRedVelvet.click();
    await addSmores.click();
    await addSmores.click();

    // Confirm 6 / 6 complete and ₱460.00 price
    await expect(page.getByText("6 / 6")).toBeVisible();
    await expect(
      page.getByText("₱460.00", { exact: true }).last(),
    ).toBeVisible();

    await page.getByRole("button", { name: /Add Box to Order/i }).click();

    // 3. Verify grouped cookie box + flavor breakdown inside Current Order
    const cartAside = page.getByRole("complementary", {
      name: /Order summary/i,
    });
    await expect(cartAside.getByText("Box of 6 — Mixed Flavors")).toBeVisible();
    await expect(cartAside.getByText("Classic Cookie")).toBeVisible();
    await expect(cartAside.getByText("Red Velvet Cookie")).toBeVisible();
    await expect(cartAside.getByText("S'mores Cookie")).toBeVisible();

    // 4. Complete Checkout (₱500 cash -> ₱40.00 change)
    await page.getByRole("button", { name: /Checkout/i }).click();
    await expect(
      page.getByRole("heading", { name: /Complete Counter Checkout/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /500\.00/ }).click();
    await expect(page.getByText("₱40.00", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Confirm Payment/i }).click();

    // 5. Verify Receipt shows the box + all 3 indented flavors
    const receiptDialog = page.getByRole("dialog");
    await expect(
      receiptDialog.getByRole("heading", { name: /Order Receipt/i }),
    ).toBeVisible({ timeout: 15_000 });

    const receiptLocator = receiptDialog.getByText(/^LC-\d{8}-\d{4}$/);
    await expect(receiptLocator).toBeVisible();
    const receiptNumber = (await receiptLocator.textContent())?.trim() ?? "";
    expect(receiptNumber).toMatch(/^LC-\d{8}-\d{4}$/);

    await expect(
      receiptDialog.getByText("Box of 6 — Mixed Flavors"),
    ).toBeVisible();
    await expect(
      receiptDialog.getByText("· 2× Classic Cookie"),
    ).toBeVisible();
    await expect(
      receiptDialog.getByText("· 2× Red Velvet Cookie"),
    ).toBeVisible();
    await expect(
      receiptDialog.getByText("· 2× S'mores Cookie"),
    ).toBeVisible();

    await receiptDialog.getByRole("button", { name: /New Order/i }).click();

    // 6. Verify Classic Cookie stock decreased by 2 in Inventory
    await page.goto("/inventory");
    await expect(
      page.getByRole("row", { name: /LC-CK-001/i }),
    ).toContainText(`${startingClassicStock - 2} /`);

    // 7. Void the test order on Dashboard to cleanly restore all 3 flavors' stock
    await page.goto("/dashboard");
    const orderRow = page.getByRole("row", { name: new RegExp(receiptNumber) });
    await expect(orderRow).toBeVisible({ timeout: 15_000 });
    await orderRow.getByRole("button", { name: /Void/i }).click();
    await page
      .getByLabel(/Reason for Voiding/i)
      .fill("Cookie Box Builder E2E cleanup");
    await page.getByRole("button", { name: /^Void Order$/i }).click();
    await expect(orderRow).toContainText(/Voided/i, { timeout: 10_000 });

    // 8. Confirm Classic Cookie stock restored to starting count
    await page.goto("/inventory");
    await expect(
      page.getByRole("row", { name: /LC-CK-001/i }),
    ).toContainText(`${startingClassicStock} /`);

    await logoutCurrentUser(page);
  });
});
