import AxeBuilder from "@axe-core/playwright";
import { CAPTCHA_FIELD } from "@moviewatchlist/shared";
import { expect, test } from "@playwright/test";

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
