import { expect, test } from "@playwright/test";

/**
 * /watchlist and /profile were renamed to match their labels. The old paths
 * redirect permanently (next.config.ts) for bookmarks and Stripe sessions
 * started before the rename.
 */
test.describe("Renamed routes", () => {
  test("/watchlist redirects to /my-shelf", async ({ page }) => {
    const response = await page.goto("/watchlist");
    await expect(page).toHaveURL(/\/my-shelf$/);
    expect(response?.ok()).toBe(true);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /^(My Shelf|Your shelf is empty)$/,
      })
    ).toBeVisible();
  });

  test("/profile redirects to /membership, keeping the query", async ({
    page,
  }) => {
    const redirects: string[] = [];
    page.on("response", (response) => {
      if (response.status() === 308) {
        redirects.push(response.headers()["location"] ?? "");
      }
    });

    await page.goto("/profile?checkout=cancelled");
    await expect(page).toHaveURL(/\/membership(\?|$)/);
    expect(redirects).toContain("/membership?checkout=cancelled");
  });
});
