import { type Page, expect, test } from "@playwright/test";

/**
 * The browser projects share one E2E account, so nothing here saves a
 * preference: hiding TV on the real profile would break every TV spec running
 * alongside. The profile read is stubbed instead, and BrowsePreferencesSync
 * copies the stubbed values into the cookies the pages read.
 */
async function stubPreferences(
  page: Page,
  preferences: {
    hidden_media: "movie" | "tv" | null;
    show_specials?: boolean;
    start_page: string;
  }
) {
  await page.route("**/rest/v1/profiles*", (route) =>
    route.fulfill({
      json: { region: "US", show_specials: false, ...preferences },
    })
  );
}

test.describe("Browse preferences", () => {
  test("Hiding TV removes the aisle switch and TV results", async ({
    page,
  }) => {
    await stubPreferences(page, { hidden_media: "tv", start_page: "movie" });

    await page.goto("/movies");
    await expect(page.getByRole("navigation", { name: "Aisles" })).toHaveCount(
      0,
      { timeout: 15_000 }
    );

    // The TV aisle sends them to Movies.
    await page.goto("/tv");
    await expect(page).toHaveURL(/\/movies$/, { timeout: 15_000 });

    await page.goto("/search?term=breaking%20bad");
    await expect(
      page.getByRole("heading", { name: /Results for "breaking bad"/ })
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('main a[href^="/tv/"]')).toHaveCount(0);
  });

  test("Hiding movies points Browse at TV", async ({ page }) => {
    await stubPreferences(page, { hidden_media: "movie", start_page: "tv" });

    await page.goto("/tv");
    await expect(page.getByRole("navigation", { name: "Aisles" })).toHaveCount(
      0,
      { timeout: 15_000 }
    );
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Browse" }).first()
    ).toHaveAttribute("href", "/tv");
  });

  test("Members land on their start page from /", async ({ page }) => {
    // The middleware reads the cookie copy; the stub keeps the sync that
    // follows from rewriting it.
    await stubPreferences(page, { hidden_media: null, start_page: "tv" });
    await page.context().addCookies([
      {
        name: "cv_start",
        url: "http://localhost:3000",
        value: "tv",
      },
    ]);

    await page.goto("/");
    await expect(page).toHaveURL(/\/tv$/);
  });

  test("The start page can't be the hidden kind", async ({ page }) => {
    await page.goto("/membership");
    const startPage = page.getByLabel("Start page");
    await expect(startPage.locator("option")).toHaveText([
      "Movies",
      "TV Shows",
      "My Shelf",
    ]);

    await expect(async () => {
      await page
        .getByLabel("Show", { exact: true })
        .selectOption({ label: "Movies only" });
      await expect(startPage.locator("option")).toHaveText(
        ["Movies", "My Shelf"],
        { timeout: 2_000 }
      );
    }).toPass({ timeout: 15_000 });
  });

  test("Specials are listed last only for members who show them", async ({
    page,
  }) => {
    const specials = page.locator('main a[href="/tv/1399/season/0"]');
    const seasonLinks = page.locator('main a[href^="/tv/1399/season/"]');

    // The default: no Specials.
    await stubPreferences(page, { hidden_media: null, start_page: "movie" });
    await page.goto("/tv/1399");
    await expect(seasonLinks.first()).toBeVisible();
    await expect(specials).toHaveCount(0);

    await page.unrouteAll();
    await stubPreferences(page, {
      hidden_media: null,
      show_specials: true,
      start_page: "movie",
    });
    await page.reload();
    await expect(specials).toBeVisible({ timeout: 15_000 });
    await expect(seasonLinks.last()).toHaveAttribute(
      "href",
      "/tv/1399/season/0"
    );
  });

  test("The Show Specials checkbox reflects the profile", async ({ page }) => {
    await page.goto("/membership");
    await expect(
      page.getByRole("checkbox", { name: "Show Specials" })
    ).toBeVisible();
  });
});
