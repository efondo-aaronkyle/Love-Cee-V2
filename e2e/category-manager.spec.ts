import { expect, test } from "@playwright/test";
import { loginAsSuperadmin, logoutCurrentUser } from "./helpers/auth";

test.describe("Category Manager -> Live SKU Guide & POS Sync", () => {
  test("creates a new category, syncs SKU guide & POS pills, renames it, and removes the empty category cleanly", async ({
    page,
  }) => {
    await loginAsSuperadmin(page);

    const suffix = String(Date.now()).slice(-3);
    const createdName = `Brownies ${suffix}`;
    const createdCode = `B${suffix.slice(-2)}`;
    const renamedName = `Fudge Bars ${suffix}`;
    const renamedCode = `F${suffix.slice(-2)}`;

    // 1. Open Inventory -> Categories dialog
    await page.goto("/inventory");
    await page.getByRole("button", { name: /^Categories$/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: /Manage Categories/i }),
    ).toBeVisible();

    // Verify Cookies is protected for the Cookie Box Builder
    await expect(dialog.getByText("Cookie Box")).toBeVisible();

    // 2. Add a new category
    await dialog.getByLabel(/Category Name/i).fill(createdName);
    await dialog.getByLabel(/SKU Code/i).fill(createdCode);
    await dialog.getByRole("button", { name: /^Add$/i }).click();

    await expect(dialog.getByText(createdName)).toBeVisible({
      timeout: 10_000,
    });
    await dialog.getByRole("button", { name: /^Done$/i }).click();

    // 3. Verify live SKU guide on Inventory immediately reflects the new code (inline or in "+N more" popover)
    const main = page.getByRole("main");
    const moreSkuBtn = main.getByRole("button", { name: /^\+\d+ more$/i });
    if (await moreSkuBtn.isVisible()) {
      await moreSkuBtn.click();
      await expect(page.getByText(createdCode, { exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
    } else {
      await expect(
        main.getByText(createdCode, { exact: true }),
      ).toBeVisible();
    }

    // 4. Verify POS category bar immediately includes the new category (inline pill or inside "More" popover)
    await page.goto("/pos");
    const inlineTab = page.getByRole("tab", { name: createdName });
    const moreCatsBtn = page.getByRole("button", {
      name: /More menu categories/i,
    });
    if (await inlineTab.isVisible().catch(() => false)) {
      await expect(inlineTab).toBeVisible();
    } else {
      await expect(moreCatsBtn).toBeVisible({ timeout: 15_000 });
      await moreCatsBtn.click();
      await expect(
        page.getByRole("tab", { name: createdName }),
      ).toBeVisible({ timeout: 10_000 });
      await page.keyboard.press("Escape");
    }

    // 5. Return to Inventory -> Categories, rename it, then remove it cleanly
    await page.goto("/inventory");
    await page.getByRole("button", { name: /^Categories$/i }).click();
    const manageDialog = page.getByRole("dialog");
    await expect(manageDialog.getByText(createdName)).toBeVisible({
      timeout: 10_000,
    });

    await manageDialog
      .getByRole("button", { name: `Edit ${createdName}` })
      .click();
    await manageDialog.getByLabel(/Edit category name/i).fill(renamedName);
    await manageDialog.getByLabel(/Edit SKU code/i).fill(renamedCode);
    await manageDialog
      .getByRole("button", { name: /Save category changes/i })
      .click();

    await expect(manageDialog.getByText(renamedName)).toBeVisible({
      timeout: 10_000,
    });

    await manageDialog
      .getByRole("button", { name: `Remove ${renamedName}` })
      .click();
    await page.getByRole("button", { name: /Remove Category/i }).click();
    await expect(manageDialog.getByText(renamedName)).toBeHidden({
      timeout: 10_000,
    });

    await manageDialog.getByRole("button", { name: /^Done$/i }).click();
    await logoutCurrentUser(page);
  });
});
