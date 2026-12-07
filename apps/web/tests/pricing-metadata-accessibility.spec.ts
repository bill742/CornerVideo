import AxeBuilder from "@axe-core/playwright";
import { BRAND, FREE_WATCHLIST_LIMIT } from "@moviewatchlist/shared";
import { expect, test } from "@playwright/test";

import { switchToDarkMode } from "./helpers/theme";

// Signed out, like most people who read it.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Pricing page", () => {
  test("has its own title, heading, description and canonical", async ({
    page,
  }) => {
    await page.goto("/pricing");

    await expect(page).toHaveTitle(`Pricing | ${BRAND.name}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Pricing" })
    ).toBeVisible();
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      new RegExp(`${FREE_WATCHLIST_LIMIT} titles`)
    );

    const canonical = await page
      .locator('link[rel="canonical"]')
      .getAttribute("href");
    expect(new URL(canonical!).pathname).toBe("/pricing");
  });

  test("compares the plans", async ({ page }) => {
    await page.goto("/pricing");

    const table = page.getByRole("table");
    await expect(
      table.getByRole("columnheader", { name: "Free" })
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: "Premium" })
    ).toBeVisible();

    const shelf = table.getByRole("row", { name: /My Shelf/ });
    await expect(shelf).toContainText(`Up to ${FREE_WATCHLIST_LIMIT} titles`);
    await expect(shelf).toContainText("Unlimited");
  });

  test("sends visitors to sign up, and Premium buyers to Membership", async ({
    page,
  }) => {
    await page.goto("/pricing");

    await expect(
      page.getByRole("link", { name: "Start your shelf — free" })
    ).toHaveAttribute("href", "/signup");

    // Only offered when the build can read prices from Stripe.
    const premium = page.getByRole("link", { name: "Get Premium" });
    if (await premium.count()) {
      await expect(premium).toHaveAttribute("href", "/membership");
    } else {
      await expect(
        page.getByText("Premium isn’t available to buy right now.")
      ).toBeVisible();
    }
  });

  test("lists offers in its JSON-LD only when it shows prices", async ({
    page,
  }) => {
    await page.goto("/pricing");

    const priced = await page
      .getByRole("link", { name: "Get Premium" })
      .count();
    const scripts = page.locator('script[type="application/ld+json"]');
    if (!priced) {
      await expect(scripts).toHaveCount(0);
      return;
    }

    const data = JSON.parse((await scripts.first().textContent())!) as {
      offers: { name: string; price: string; priceCurrency: string }[];
    };
    expect(data.offers[0]).toMatchObject({ name: "Free", price: "0" });
    for (const offer of data.offers) {
      expect(offer.price).toMatch(/^\d+(\.\d{2})?$/);
      expect(offer.priceCurrency).toMatch(/^[A-Z]{3}$/);
    }
  });

  test("is listed in the sitemap", async ({ page, request }) => {
    await page.goto("/pricing");
    const canonical = await page
      .locator('link[rel="canonical"]')
      .getAttribute("href");

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain(`<loc>${canonical}</loc>`);
  });

  test("has no detectable accessibility issues", async ({ page }) => {
    await page.goto("/pricing");

    const light = await new AxeBuilder({ page }).analyze();
    expect(light.violations).toEqual([]);

    await switchToDarkMode(page);
    const dark = await new AxeBuilder({ page }).analyze();
    expect(dark.violations).toEqual([]);
  });
});
