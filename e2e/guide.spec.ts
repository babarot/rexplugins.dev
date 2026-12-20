import type { Page } from "@playwright/test";
import type { GitHubRepo } from "../src/lib/repo.ts";
import { expect, test } from "./fixtures.ts";

async function stubRepo(page: Page, id: string, repo: Partial<GitHubRepo> | number): Promise<void> {
  await page.route(`https://api.github.com/repos/${id}`, (route) => {
    if (typeof repo === "number") return route.fulfill({ status: repo, json: { message: "Not Found" } });
    const [owner = "", name = ""] = id.split("/");
    return route.fulfill({
      json: {
        full_name: id,
        name,
        owner: { login: owner, avatar_url: "https://avatars.githubusercontent.com/u/1" },
        description: "A repository",
        stargazers_count: 7,
        language: "Go",
        pushed_at: "2026-12-19T12:00:00Z",
        topics: [],
        fork: false,
        archived: false,
        ...repo,
      },
    });
  });
}

const view = (page: Page) => page.locator("html");

test.describe("get-listed guide", () => {
  test("sits under the list, without a way back", async ({ staged: page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Get your plugin listed" })).toBeAttached();
    await expect(page.locator("#back")).toBeHidden();
  });

  test("opens as its own view from the header, and the same button leads back", async ({ staged: page }) => {
    await page.goto("/");
    const cta = page.locator("#cta");
    await cta.click();
    await expect(page).toHaveURL(/#get-listed$/);
    await expect(view(page)).toHaveAttribute("data-view", "guide");
    await expect(page.locator("#list-view")).toBeHidden();
    await expect(page.getByRole("heading", { name: "Get your plugin listed" })).toBeFocused();
    await expect(cta).toHaveText("Browse plugins");

    await cta.click();
    await expect(view(page)).toHaveAttribute("data-view", "list");
    await expect(page).not.toHaveURL(/#get-listed/);
    await expect(page.locator("#list-view")).toBeVisible();
    await expect(cta).toHaveText("Get your plugin listed");
  });

  test("opens straight from a shared link, and Browse plugins goes to the list", async ({ staged: page }) => {
    await page.goto("/#get-listed");
    await expect(view(page)).toHaveAttribute("data-view", "guide");
    await page.locator("#back").click();
    await expect(view(page)).toHaveAttribute("data-view", "list");
    await expect(page.locator("#grid .block")).toHaveCount(48);
  });

  test("follows the browser's back button", async ({ staged: page }) => {
    await page.goto("/");
    await page.locator("#cta").click();
    await expect(view(page)).toHaveAttribute("data-view", "guide");
    await page.goBack();
    await expect(view(page)).toHaveAttribute("data-view", "list");
  });

  test("goes back to the search with /", async ({ staged: page }) => {
    await page.goto("/#get-listed");
    await page.locator("body").press("/");
    await expect(view(page)).toHaveAttribute("data-view", "list");
    await expect(page.getByRole("searchbox", { name: "Search plugins" })).toBeFocused();
  });
});

test.describe("card preview", () => {
  test.beforeEach(async ({ staged: page }) => {
    await page.goto("/#get-listed");
  });

  const repoInput = (page: Page) => page.getByRole("textbox", { name: "Repository, as owner/repo" });
  const status = (page: Page) => page.locator("#preview-status");
  const card = (page: Page) => page.locator("#preview-card .block");

  test("starts with a sample card and nothing to copy", async ({ staged: page }) => {
    await expect(card(page)).toContainText("you/your-plugin");
    await expect(page.locator("#cmd-copy")).toBeHidden();
  });

  test("shows an untagged repository's card and the command for it", async ({ staged: page }) => {
    await stubRepo(page, "erin/rex-new", {});
    await repoInput(page).fill("https://github.com/erin/rex-new");
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(status(page)).toContainText("erin/rex-new is not tagged yet");
    await expect(status(page)).toHaveAttribute("data-tone", "warn");
    await expect(card(page)).toContainText("erin/rex-new");
    await expect(card(page)).toContainText("A repository");
    await expect(page.locator("#cmd")).toHaveText("gh repo edit erin/rex-new --add-topic rex-plugin");
    await expect(page.locator("#cmd-copy")).toBeVisible();
  });

  test("copies the command", async ({ staged: page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await stubRepo(page, "erin/rex-new", {});
    await repoInput(page).fill("erin/rex-new");
    await repoInput(page).press("Enter");
    await page.locator("#cmd-copy").click();
    await expect(page.locator("#cmd-copy")).toHaveText("Copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "gh repo edit erin/rex-new --add-topic rex-plugin",
    );
  });

  test("shows a listed plugin's card as the list has it", async ({ staged: page }) => {
    await stubRepo(page, "alice/rex-plugin-01", { topics: ["rex-plugin"] });
    await repoInput(page).fill("alice/rex-plugin-01");
    await repoInput(page).press("Enter");
    await expect(status(page)).toContainText("alice/rex-plugin-01 is listed");
    await expect(status(page)).toHaveAttribute("data-tone", "ok");
    await expect(card(page)).toContainText("Plugin number 1,");
  });

  test("says when a repository does not exist, and puts the sample back", async ({ staged: page }) => {
    await stubRepo(page, "erin/rex-new", {});
    await repoInput(page).fill("erin/rex-new");
    await repoInput(page).press("Enter");
    await expect(card(page)).toContainText("erin/rex-new");
    await stubRepo(page, "erin/missing", 404);
    await repoInput(page).fill("erin/missing");
    await repoInput(page).press("Enter");
    await expect(status(page)).toContainText("There is no public repository named erin/missing");
    await expect(card(page)).toContainText("you/your-plugin");
  });

  test("asks for owner/repo when the input is not one", async ({ staged: page }) => {
    await repoInput(page).fill("just-a-name");
    await repoInput(page).press("Enter");
    await expect(status(page)).toContainText("Enter it as owner/repo");
  });

  test("lets / be typed in the repository field", async ({ staged: page }) => {
    await repoInput(page).pressSequentially("erin/rex");
    await expect(repoInput(page)).toHaveValue("erin/rex");
    await expect(view(page)).toHaveAttribute("data-view", "guide");
  });
});
