import { expect, test } from "@playwright/test";

test.describe("Header", () => {
  test("Members reach My Shelf in one click", async ({ page }) => {
    await page.goto("/movies");

    const shelfLink = page
      .getByRole("banner")
      .getByRole("link", { name: "My Shelf" });
    await expect(shelfLink).toBeVisible();

    await shelfLink.click();
    await expect(page).toHaveURL(/\/watchlist$/);
    await expect(shelfLink).toHaveAttribute("aria-current", "page");
  });

  test("Signed-out visitors see Sign in, not My Shelf", async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await page.goto("/movies");

    const banner = page.getByRole("banner");
    await expect(banner.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(banner.getByRole("link", { name: "My Shelf" })).toHaveCount(0);

    await context.close();
  });
});
