import AxeBuilder from "@axe-core/playwright";
import { CAPTCHA_FAILED_MESSAGE, CAPTCHA_FIELD } from "@moviewatchlist/shared";
import { expect, test } from "@playwright/test";

import { captchaEnforced, usesTestSiteKey } from "./helpers/session";
import { switchToDarkMode } from "./helpers/theme";

// The auth forms are for signed-out visitors.
test.use({ storageState: { cookies: [], origins: [] } });

// The forms whose Supabase call needs a captchaToken once CAPTCHA protection
// is on. Change password, on Membership, uses the same TurnstileField.
const FORMS = [
  { button: "Sign in", path: "/login" },
  { button: "Create account", path: "/signup" },
  { button: "Send reset link", path: "/forgot-password" },
];

test.describe("Turnstile", () => {
  test.skip(
    !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY is not set; use Cloudflare's test key 1x00000000000000000000AA"
  );

  for (const { button, path } of FORMS) {
    test(`${path} posts a token with the form`, async ({ page }) => {
      await page.goto(path);
      const form = page.locator("form", {
        has: page.getByRole("button", { name: button }),
      });
      // The test key passes at once and fills the hidden field the server
      // action hands to Supabase.
      await expect(form.locator(`input[name="${CAPTCHA_FIELD}"]`)).toHaveValue(
        /.+/,
        { timeout: 15_000 }
      );
    });
  }

  test("Sign-in says so when Supabase refuses the token", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one browser is enough");
    test.skip(
      !(await captchaEnforced()),
      "CAPTCHA protection is off in Supabase"
    );
    test.skip(
      !usesTestSiteKey(),
      "needs a test key, whose tokens a real secret always refuses"
    );

    await page.goto("/login");
    await expect(page.locator(`input[name="${CAPTCHA_FIELD}"]`)).toHaveValue(
      /.+/,
      { timeout: 15_000 }
    );
    // An address that can't exist: Supabase checks the token before the
    // credentials, so no account is involved.
    await page.getByLabel("Email").fill("captcha-check@example.invalid");
    await page.getByLabel("Password").fill("not-a-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText(CAPTCHA_FAILED_MESSAGE)).toBeVisible();
  });

  test("The widget adds no accessibility issues", async ({ page }) => {
    const token = page.locator(`input[name="${CAPTCHA_FIELD}"]`);

    await page.goto("/login");
    await expect(token).toHaveValue(/.+/, { timeout: 15_000 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    // A theme change replaces the widget, so wait for the new one's token.
    await switchToDarkMode(page);
    await expect(token).toHaveValue(/.+/, { timeout: 15_000 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
});
