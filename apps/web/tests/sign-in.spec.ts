import { expect, test } from "@playwright/test";

import { sessionCookies } from "./helpers/session";

// The browser projects reuse the session written by auth.setup.ts. Start from
// a clean context so each test makes its own.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Sign in", () => {
  // Each test makes a magic link for the shared account, and a new link
  // cancels the last one.
  test.describe.configure({ mode: "serial" });

  test("Header shows the account menu without a further navigation", async ({
    baseURL,
    page,
  }, testInfo) => {
    // One project only. This signs in to the same account the other specs
    // share, and running it per browser destabilised them — a full
    // suite went from 84 passing to one watchlist failure per run, in a
    // different test each time. The behaviour under test is client-side state,
    // not anything browser-specific, so a second and third sign-in buys
    // coverage that is not worth what it costs the rest of the run.
    test.skip(
      testInfo.project.name !== "chromium",
      "signs in to the shared account"
    );

    // Signed out, on the sign-in page.
    await page.goto("/login");
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Sign in" })).toBeVisible();

    // What the sign-in server action does, minus the form: the session
    // cookie appears without supabase-js in this tab taking part, then a
    // navigation that keeps the root layout mounted. The form itself can't be
    // driven once CAPTCHA protection is on (see helpers/session.ts).
    await page.context().addCookies(await sessionCookies(baseURL!));
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await page.waitForURL(/\/forgot-password$/);

    // The regression: signing in is a server action, so supabase-js in this tab
    // never sees it, and the header — which lives in the root layout and
    // survives the redirect without remounting — kept offering "Sign in" to
    // someone already signed in. Detail pages looked right only because their
    // buttons mount fresh. Asserting here, with no further navigation, is the
    // whole point of the test.
    await expect(
      header.getByRole("button", { name: "User menu" })
    ).toBeVisible();
    await expect(header.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  });

  test("Signing out clears the header without re-rendering the layout", async ({
    baseURL,
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "signs in to the shared account"
    );
    // React strips this warning from production builds, and CI serves one, so
    // the assertion below would pass there whether or not the bug was present.
    // Skipping says that outright rather than reporting a green run as proof.
    test.skip(
      !!process.env.CI,
      "the warning only exists in development builds of React"
    );

    // Only React's own warnings matter here; a failed TMDB image or an
    // extension writing to the console should not fail the run.
    const reactWarnings: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        reactWarnings.push(message.text());
      }
    });

    // A session of its own, so signing out leaves the shared one alone.
    await page.context().addCookies(await sessionCookies(baseURL!));
    await page.goto("/movies");

    await page.getByRole("button", { name: "User menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();

    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("button", { name: "User menu" })).toHaveCount(
      0
    );

    // The header is client state, so on its own it only proves the browser
    // thinks the session is gone. Sign-out now happens in the browser rather
    // than through a server action, which makes it worth confirming the server
    // agrees: a protected route has to bounce.
    await page.goto("/my-shelf");
    await expect(page).toHaveURL(/\/login/);

    // Sign-out used to go through a server action, and a server-action redirect
    // makes React re-render the root layout on the client. next-themes keeps a
    // <script> there to set the theme before paint, which React will not
    // execute client-side and warns about — on every sign-out.
    expect(
      reactWarnings.filter((text) => /script tag/i.test(text)),
      "React warned about a script tag — the layout is being re-rendered on the client"
    ).toEqual([]);

    // Nothing to restore. Sign-out uses `local` scope, so it ends this
    // context's session and leaves the shared one from auth.setup.ts alone.
    // Under the default `global` scope it revoked every session on the account,
    // and the projects running after Chromium failed on dead tokens — as
    // watchlist failures that had nothing to do with the watchlist.
  });
});
