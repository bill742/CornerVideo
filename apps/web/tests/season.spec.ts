import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";

/**
 * Season 1 of a different show per browser project: they share one test
 * account, so one project's cleanup must never undo another's marks. Marking a
 * season also puts the show on the shelf, so these must not be any other
 * spec's shelf fixtures (watchlist.spec.ts uses 1399, 1396 and 66732).
 */
const SHOWS: Record<string, number> = {
  chromium: 60625,
  firefox: 100088,
  webkit: 94997,
};

function showFor(projectName: string) {
  const show = SHOWS[projectName];
  if (!show) throw new Error(`No season fixture for project ${projectName}`);
  return show;
}

function seasonPathFor(projectName: string) {
  return `/tv/${showFor(projectName)}/season/1`;
}

/** The detail-page shelf toggle, once it has resolved the member's row. */
async function shelfToggle(page: Page, showPath: string) {
  await page.goto(showPath);
  const toggle = page.getByRole("button", {
    name: /^(Add to shelf|Remove from shelf)$/,
  });
  await expect(toggle).toBeVisible({ timeout: 20_000 });
  return toggle;
}

async function removeFromShelf(page: Page, showPath: string) {
  const toggle = await shelfToggle(page, showPath);
  if ((await toggle.innerText()).trim() === "Remove from shelf") {
    await toggle.click();
    await expect(toggle).toHaveAccessibleName("Add to shelf", {
      timeout: 15_000,
    });
  }
}

/**
 * Unmark every watched episode, so the account is left as it was found.
 *
 * Each step waits for the server-rendered "N/M watched" count to drop. The
 * buttons update optimistically, so clicking on their say-so can land on a row
 * whose optimistic state has just ended, before the server's re-render
 * arrives, and unmark an episode that's already unmarked.
 */
async function unmarkAll(page: Page) {
  const progress = page.getByText(/^\d+\/\d+ watched$/);
  const watchedCount = async () =>
    Number((await progress.innerText()).split("/")[0]);

  let remaining = await watchedCount();
  while (remaining > 0) {
    const from = remaining;
    // Retried for the same reason as Mark all: a click before hydration is
    // dropped. An extra unmark here only gets to zero sooner.
    await expect(async () => {
      await page
        .getByRole("button", { name: "Mark unwatched" })
        .first()
        .click();
      await expect(progress).not.toHaveText(new RegExp(`^${from}/`), {
        timeout: 5_000,
      });
    }).toPass({ timeout: 30_000 });
    remaining = await watchedCount();
  }
  await page.reload();
  await expect(progress).toHaveText(/^0\//);
}

test.describe("Season page", () => {
  test("Mark all as watched marks every episode", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const path = seasonPathFor(testInfo.project.name);
    const showPath = `/tv/${showFor(testInfo.project.name)}`;

    // Start clean, in case an earlier run stopped partway.
    await removeFromShelf(page, showPath);
    await page.goto(path);
    await unmarkAll(page);
    await page.reload();

    const markAll = page.getByRole("button", { name: "Mark all as watched" });
    await expect(markAll).toBeEnabled({ timeout: 15_000 });
    const done = page.getByRole("button", { name: "All episodes watched" });
    // The button is server rendered, so a click can land before React attaches
    // its handler and be dropped (WebKit, mostly). Marking twice is harmless.
    await expect(async () => {
      if (await markAll.isVisible()) await markAll.click();
      await expect(done).toBeDisabled({ timeout: 3_000 });
    }).toPass({ timeout: 20_000 });
    await expect(
      page.getByRole("button", { name: "Mark watched" })
    ).toHaveCount(0);
    // The button flips optimistically; this count is server rendered, so it
    // changes only once the write (and the shelf sync) has finished.
    await expect(page.getByText(/^(\d+)\/\1 watched$/)).toBeVisible({
      timeout: 15_000,
    });

    // Stored, not just optimistic.
    await page.reload();
    await expect(done).toBeDisabled();

    // Watching episodes puts the show on the shelf, as on mobile.
    const toggle = await shelfToggle(page, showPath);
    await expect(toggle).toHaveAccessibleName("Remove from shelf");

    await page.goto(path);
    await unmarkAll(page);
    await page.reload();
    await expect(markAll).toBeEnabled();
    await removeFromShelf(page, showPath);
  });

  test("Signed-out visitors don't see the episode controls", async ({
    browser,
  }, testInfo) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await page.goto(seasonPathFor(testInfo.project.name));

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Mark all as watched" })
    ).toHaveCount(0);

    await context.close();
  });

  test("An episode opens to show its details, signed in or not", async ({
    browser,
  }) => {
    // Read-only, so every browser project can share one show.
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await page.goto("/tv/1399/season/1");

    const episode = page.getByRole("button", { name: /^E1 Winter Is Coming/ });
    await expect(episode).toHaveAttribute("aria-expanded", "false");
    const details = page.locator(
      `#${await episode.getAttribute("aria-controls")}`
    );
    await expect(details).toBeHidden();

    // Server rendered, so retry a click that lands before hydration.
    await expect(async () => {
      await episode.click();
      await expect(episode).toHaveAttribute("aria-expanded", "true", {
        timeout: 2_000,
      });
    }).toPass({ timeout: 15_000 });

    await expect(details).toBeVisible();
    await expect(details).toContainText("Jon Arryn");
    await expect(details).toContainText("out of 10");

    // Let the slide-and-fade finish first: mid-fade text is partly transparent
    // and fails axe's contrast check.
    await expect
      .poll(() => details.evaluate((el) => getComputedStyle(el).opacity))
      .toBe("1");

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);

    await episode.click();
    await expect(episode).toHaveAttribute("aria-expanded", "false");
    await expect(details).toBeHidden();

    await context.close();
  });

  test("Has no accessibility violations", async ({ page }, testInfo) => {
    await page.goto(seasonPathFor(testInfo.project.name));
    await expect(
      page.getByRole("button", {
        name: /Mark all as watched|All episodes watched/,
      })
    ).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
