import { expect, fixtureIndex, stagePage, test } from "./fixtures.ts";

test.describe("plugin list", () => {
  test.beforeEach(async ({ staged: page }) => {
    await page.goto("/");
  });

  test("shows a page of cards and the rest behind Show more", async ({ staged: page }) => {
    const cards = page.locator("#grid .block");
    await expect(cards).toHaveCount(48);
    const more = page.getByRole("button", { name: /Show more/ });
    await expect(more).toHaveText("Show more 4 left");
    await more.click();
    await expect(cards).toHaveCount(52);
    await expect(more).toBeHidden();
  });

  test("links each card to its repository", async ({ staged: page }) => {
    const first = page.locator("#grid .block").first();
    await expect(first).toHaveAttribute("href", "https://github.com/bob/rex-plugin-50");
    await expect(first).toHaveAttribute("target", "_blank");
  });

  test("says how fresh the index is", async ({ staged: page }) => {
    await expect(page.locator("footer")).toContainText("Index last changed 2 hours ago");
  });

  test("links to the site's own repository", async ({ staged: page }) => {
    const source = page.locator("footer").getByRole("link", { name: "Source on GitHub" });
    await expect(source).toHaveAttribute("href", "https://github.com/babarot/rexplugins.dev");
  });

  test("searches as you type, and says so when nothing matches", async ({ staged: page }) => {
    const search = page.getByRole("searchbox", { name: "Search plugins" });
    await expect(search).toHaveAttribute("placeholder", "Search 52 plugins");
    await search.fill("rex-plugin-07");
    await expect(page.locator("#grid .block")).toHaveCount(1);
    await expect(page.locator("#count")).toHaveText("1 of 52");
    await search.fill("no such plugin");
    await expect(page.locator("#grid .block")).toHaveCount(0);
    await expect(page.locator("#state")).toContainText("Nothing matches “no such plugin”");
  });

  test("clears the search with Escape", async ({ staged: page }) => {
    const search = page.getByRole("searchbox", { name: "Search plugins" });
    await search.fill("rex-plugin-07");
    await search.press("Escape");
    await expect(search).toHaveValue("");
    await expect(page.locator("#grid .block")).toHaveCount(48);
  });

  test("jumps to the search with /", async ({ staged: page }) => {
    await page.locator("body").press("/");
    await expect(page.getByRole("searchbox", { name: "Search plugins" })).toBeFocused();
  });

  test("filters by topic, and a second click clears it", async ({ staged: page }) => {
    const topic = page.getByRole("group", { name: "Filter by topic" }).getByRole("button", { name: "clipboard" });
    await topic.click();
    await expect(topic).toHaveAttribute("aria-pressed", "true");
    const count = await page.locator("#grid .block").count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(48);
    for (const tags of await page.locator("#grid .block .tags").allTextContents()) expect(tags).toContain("clipboard");
    await topic.click();
    await expect(topic).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#grid .block")).toHaveCount(48);
  });

  test("opens with what is trending, and a second click on a sort goes back to it", async ({ staged: page }) => {
    const sorts = page.getByRole("group", { name: "Sort" });
    const label = page.getByText("Trending this week");
    const shownIds = page.locator("#grid .block .id");
    // The plugins that gained stars, smallest first, then the last updated.
    const trending = [50, 41, 32, 23, 14, 5, 8].map((n) => new RegExp(`rex-plugin-${String(n).padStart(2, "0")}$`));
    const expectTrending = async () => {
      await expect(sorts.locator('[aria-pressed="true"]')).toHaveCount(0);
      await expect(label).toBeVisible();
      for (const [i, id] of trending.entries()) await expect(shownIds.nth(i)).toHaveText(id);
    };
    await expectTrending();
    const popular = sorts.getByRole("button", { name: "Popular" });
    await popular.click();
    await expect(label).toBeHidden();
    await expect(shownIds.first()).toHaveText(/rex-plugin-01$/);
    await popular.click();
    await expectTrending();
  });

  test("sorts by stars, last update and creation", async ({ staged: page }) => {
    const { plugins } = fixtureIndex();
    const order = (value: (p: (typeof plugins)[number]) => number) =>
      [...plugins].sort((a, b) => value(b) - value(a)).map((p) => p.id);
    const expected = {
      Popular: order((p) => p.stars),
      "Recently updated": order((p) => Date.parse(p.pushedAt)),
      New: order((p) => Date.parse(p.createdAt)),
    };
    // Each order must differ, or a sort that does nothing would still pass.
    expect(new Set(Object.values(expected).map((ids) => ids[0])).size).toBe(3);

    const shownIds = page.locator("#grid .block .id");
    const sorts = page.getByRole("group", { name: "Sort" });
    for (const name of ["Recently updated", "New", "Popular"] as const) {
      await sorts.getByRole("button", { name }).click();
      await expect(sorts.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
      await expect(shownIds).toHaveText(expected[name].slice(0, 48));
    }
  });

  test("switches between dark and light, and remembers the choice", async ({ staged: page }) => {
    const root = page.locator("html");
    const before = await root.getAttribute("data-theme");
    await page.locator("#theme").click();
    const after = before === "light" ? "dark" : "light";
    await expect(root).toHaveAttribute("data-theme", after);
    await page.reload();
    await expect(root).toHaveAttribute("data-theme", after);
  });
});

test("keeps the sorts on one line on a phone, with the rest a scroll away", async ({ page }) => {
  await stagePage(page);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const popular = await page.getByRole("button", { name: "Popular" }).boundingBox();
  const label = page.getByText("Trending this week");
  const box = await label.boundingBox();
  if (!popular || !box) throw new Error("the sorts are not laid out");
  expect(box.y).toBeGreaterThan(popular.y);
  expect(box.y + box.height).toBeLessThan(popular.y + popular.height);
  await expect(label).not.toBeInViewport({ ratio: 1 });
  await label.scrollIntoViewIfNeeded();
  await expect(label).toBeInViewport({ ratio: 1 });
  // The page itself does not scroll sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("says so when the index cannot be loaded", async ({ page }) => {
  await stagePage(page, null);
  await page.goto("/");
  await expect(page.locator("#state")).toContainText("The plugin index could not be loaded");
  await expect(page.locator("footer")).toContainText("Index unavailable");
});

test("keeps a card's footer on one line, hiding a tag that does not fit", async ({ page }) => {
  const index = fixtureIndex();
  const first = index.plugins[0];
  if (!first) throw new Error("the fixture has no plugins");
  first.topics = ["a-rather-long-topic-name", "another-quite-long-topic"];
  await stagePage(page, index);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");

  const card = page.locator("#grid .block", { hasText: first.name });
  const foot = card.locator(".block-foot");
  const date = await foot.locator(".updated").boundingBox();
  const tags = card.locator(".tags span");
  const firstTag = await tags.nth(0).boundingBox();
  const secondTag = await tags.nth(1).boundingBox();
  const box = await card.locator(".tags").boundingBox();
  if (!date || !firstTag || !secondTag || !box) throw new Error("the footer is not laid out");

  // The first tag shares the date's line; the second falls below the box and is clipped.
  expect(Math.abs(firstTag.y - box.y)).toBeLessThan(2);
  expect(Math.abs(date.y + date.height / 2 - (firstTag.y + firstTag.height / 2))).toBeLessThan(3);
  expect(secondTag.y).toBeGreaterThanOrEqual(box.y + box.height);
});
