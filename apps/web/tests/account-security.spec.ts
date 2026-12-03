import { type Page, expect, test } from "@playwright/test";

/**
 * The browser projects share one E2E account, so nothing here may really
 * change its password or end its sessions. The password tests cover only the
 * paths that refuse before anything changes; the success path changes the
 * shared password and is checked by hand. The global sign-out is intercepted
 * at Supabase's logout endpoint.
 */
const LOGOUT_URL = "**/auth/v1/logout**";

async function fillPasswords(
  page: Page,
  current: string,
  next: string,
  confirm: string
) {
  await page.getByLabel("Current password").fill(current);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Confirm new password").fill(confirm);
}

/** Server rendered, so retry a submit that lands before hydration. */
async function submitUntilAlert(page: Page, text: string) {
  const alert = page.getByRole("alert").filter({ hasText: text });
  await expect(async () => {
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(alert).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
}

test.describe("Sign-in and security", () => {
  test("refuses new passwords that don't match", async ({ page }) => {
    await page.goto("/membership");
    await fillPasswords(page, "whatever-current", "new-pass-1", "new-pass-2");
    await submitUntilAlert(page, "The new passwords don't match.");
  });

  test("refuses a new password that's the same as the current one", async ({
    page,
  }) => {
    await page.goto("/membership");
    await fillPasswords(page, "same-pass-1", "same-pass-1", "same-pass-1");
    await submitUntilAlert(page, "Choose a password you aren't already using.");
  });

  test("refuses a wrong current password", async ({ page }) => {
    await page.goto("/membership");
    await fillPasswords(
      page,
      "definitely-not-the-password",
      "new-pass-123",
      "new-pass-123"
    );
    await submitUntilAlert(page, "Your current password is incorrect.");
    // Still signed in.
    await expect(
      page.getByRole("heading", { level: 1, name: "Membership" })
    ).toBeVisible();
  });

  test("Sign out on all devices ends every session and says so", async ({
    page,
  }) => {
    let scope: string | null = null;
    await page.route(LOGOUT_URL, (route) => {
      scope = new URL(route.request().url()).searchParams.get("scope");
      return route.fulfill({ status: 204 });
    });

    await page.goto("/membership");
    const button = page.getByRole("button", {
      name: "Sign out on all devices",
    });
    await expect(async () => {
      await button.click();
      await expect(page).toHaveURL(/\/login\?/, { timeout: 5_000 });
    }).toPass({ timeout: 30_000 });

    expect(scope).toBe("global");
    await expect(
      page.getByText("You've been signed out on all your devices.")
    ).toBeVisible();
  });
});
