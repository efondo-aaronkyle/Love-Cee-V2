import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { generateTotpCode } from "../src/server/auth/totp";
import { loginAs, loginAsSuperadmin } from "./helpers/auth";

async function signOut(page: Page): Promise<void> {
  await page.request.post("/api/auth/logout");
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: /Welcome back/i }),
  ).toBeVisible();
}

test.describe("Account Security — Change Password, Authenticator MFA & Passkeys", () => {
  test("supports password change, Authenticator App 2FA with backup code, and WebAuthn Passkey sign-in", async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    const suffix = randomBytes(3).toString("hex");
    const username = `mfa_staff_${suffix}`;
    const email = `${username}@lovecee.test`;
    const initialPassword = `InitPass-${suffix}!`;
    const updatedPassword = `NewPass-${suffix}!`;

    // 1. Create an isolated test user as superadmin so seeded accounts stay untouched
    await loginAsSuperadmin(page);

    const rolesRes = await page.request.get("/api/roles");
    expect(rolesRes.ok()).toBe(true);
    const rolesPayload = (await rolesRes.json()) as {
      ok: true;
      data: { roles: { id: number; name: string }[] };
    };
    const adminRole = rolesPayload.data.roles.find((r) => r.name === "admin");
    expect(adminRole).toBeDefined();

    const createUserRes = await page.request.post("/api/users", {
      data: {
        fullName: `MFA Tester ${suffix}`,
        username,
        email,
        password: initialPassword,
        roleId: adminRole!.id,
      },
    });
    expect(createUserRes.ok()).toBe(true);
    const createdUser = (await createUserRes.json()) as {
      ok: true;
      data: { user: { id: number } };
    };

    await signOut(page);

    try {
      // 2. Sign in as the new staff user and open Account & Security from sidebar menu
      await loginAs(page, username, initialPassword);
      await page
        .getByRole("button", { name: /Staff account menu/i })
        .click({ position: { x: 180, y: 20 } });
      await page.getByRole("menuitem", { name: /Account & Security/i }).click();
      await expect(page).toHaveURL(/\/account/);
      await expect(
        page.getByRole("heading", { name: /Account & Security/i }),
      ).toBeVisible();

      // 3. Change Password
      await page.getByLabel(/^Current Password$/i).fill(initialPassword);
      await page.getByLabel(/^New Password$/i).fill(updatedPassword);
      await page.getByLabel(/^Confirm New Password$/i).fill(updatedPassword);
      await page.getByRole("button", { name: /Save New Password/i }).click();
      await expect(
        page.getByText(/Password updated/i).first(),
      ).toBeVisible();

      // Verify old password fails and new password works
      await signOut(page);
      await page.getByLabel(/Username or Email/i).fill(username);
      await page.getByLabel(/^Password$/i).fill(initialPassword);
      await page.getByRole("button", { name: /^Sign In$/i }).click();
      await expect(
        page.getByRole("alert").filter({ hasText: /Invalid/i }),
      ).toBeVisible();

      await loginAs(page, username, updatedPassword);
      await page.goto("/account");

      // 4. Enable Authenticator App (TOTP)
      await page.getByRole("button", { name: /^Set Up$/i }).click();
      const setupDialog = page.getByRole("dialog");
      await expect(setupDialog).toBeVisible();

      const manualKey = (
        await setupDialog.locator("code").innerText()
      ).replace(/\s+/g, "");
      expect(manualKey.length).toBeGreaterThanOrEqual(16);

      const totpCode = generateTotpCode(manualKey);
      await setupDialog
        .getByLabel(/Enter the 6-digit code/i)
        .fill(totpCode);
      await setupDialog
        .getByRole("button", { name: /Verify & Turn On/i })
        .click();

      // Capture the first backup code from the recovery dialog
      const backupDialog = page.getByRole("dialog");
      await expect(
        backupDialog.getByRole("heading", { name: /Save Your Backup Codes/i }),
      ).toBeVisible();
      const firstBackupCode = (
        await backupDialog
          .locator("div.font-mono")
          .first()
          .innerText()
      ).trim();
      expect(firstBackupCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

      await backupDialog
        .getByRole("button", { name: /Done, I Saved Them/i })
        .click();
      await expect(page.getByText(/Extra Security On/i)).toBeVisible();
      await expect(page.getByText(/8 backup codes left/i)).toBeVisible();

      // 5. Sign out and verify 2-Step Verification using the backup code
      await signOut(page);
      await page.getByLabel(/Username or Email/i).fill(username);
      await page.getByLabel(/^Password$/i).fill(updatedPassword);
      await page.getByRole("button", { name: /^Sign In$/i }).click();

      await expect(
        page.getByRole("heading", { name: /Enter Your Code/i }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: /Use a backup code instead/i })
        .click();
      await page.getByLabel(/Backup Code/i).fill(firstBackupCode);
      await page.getByRole("button", { name: /Verify & Sign In/i }).click();

      await page.waitForURL((url) => !url.pathname.startsWith("/login"));
      await page.goto("/account");
      await expect(page.getByText(/7 backup codes left/i)).toBeVisible();

      // 6. Disable Authenticator App with password confirmation
      await page.getByRole("button", { name: /Turn Off/i }).click();
      const disableDialog = page.getByRole("dialog");
      await disableDialog
        .getByLabel(/Current Password/i)
        .fill(updatedPassword);
      await disableDialog.getByRole("button", { name: /^Turn Off$/i }).click();
      await expect(page.getByText(/Password Only/i)).toBeVisible();

      // 7. Register & test a real WebAuthn Passkey via Chrome Virtual Authenticator
      const cdp = await context.newCDPSession(page);
      await cdp.send("WebAuthn.enable");
      const { authenticatorId } = await cdp.send(
        "WebAuthn.addVirtualAuthenticator",
        {
          options: {
            protocol: "ctap2",
            transport: "internal",
            hasResidentKey: true,
            hasUserVerification: true,
            isUserVerified: true,
          },
        },
      );

      try {
        await page.getByRole("button", { name: /Add Device/i }).click();
        const passkeyDialog = page.getByRole("dialog");
        await passkeyDialog.getByLabel(/Device Name/i).fill("Counter Laptop");
        await passkeyDialog.getByRole("button", { name: /Continue/i }).click();

        await expect(
          page.getByText("Counter Laptop", { exact: true }),
        ).toBeVisible();
        await expect(page.getByText(/Extra Security On/i)).toBeVisible();

        // Sign out and sign right back in with one-tap Passkey Sign-In
        await signOut(page);
        await page
          .getByRole("button", { name: /Sign in with a Passkey/i })
          .click();
        await page.waitForURL((url) => !url.pathname.startsWith("/login"));

        // Remove passkey cleanly
        await page.goto("/account");
        await page
          .getByRole("button", { name: /Remove Counter Laptop/i })
          .click();
        await page
          .getByRole("alertdialog")
          .getByRole("button", { name: /Remove Device/i })
          .click();
        await expect(page.getByText(/No devices saved yet/i)).toBeVisible();
      } finally {
        await cdp
          .send("WebAuthn.removeVirtualAuthenticator", { authenticatorId })
          .catch(() => undefined);
      }
    } finally {
      // Deactivate the temporary test user so local DB stays tidy
      await signOut(page).catch(() => undefined);
      await loginAsSuperadmin(page);
      await page.request
        .patch(`/api/users/${createdUser.data.user.id}`, {
          data: {
            fullName: `MFA Tester ${suffix}`,
            username,
            email,
            roleId: adminRole!.id,
            isActive: false,
          },
        })
        .catch(() => undefined);
    }
  });
});
