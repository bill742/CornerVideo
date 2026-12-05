import { expect, test as setup } from "@playwright/test";

import { AUTH_STATE } from "../playwright.config";
import { sessionCookies } from "./helpers/session";

/**
 * Signs in once so the browser projects can reach the protected routes.
 *
 * Not through /login: once CAPTCHA protection is on, the form needs a
 * Turnstile token the tests can't get. sessionCookies() signs the E2E account
 * in through the admin API instead (see helpers/session.ts), with E2E_EMAIL
 * and E2E_SUPABASE_SECRET_KEY from `.env` locally (loaded by
 * playwright.config.ts) or the repository secrets in CI.
 *
 * The account writes to the same Supabase project as production, so specs must
 * only touch rows they created — see the per-project ids in watchlist.spec.ts.
 */
setup("authenticate", async ({ baseURL, page }) => {
  await page.context().addCookies(await sessionCookies(baseURL!));

  // Protected routes redirect when unauthenticated; reaching this one proves
  // the session cookie works.
  await page.goto("/my-shelf");
  await expect(page).toHaveURL(/\/my-shelf$/);

  await page.context().storageState({ path: AUTH_STATE });
});
