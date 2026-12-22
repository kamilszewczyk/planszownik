import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("search ignores Polish characters", async ({ page }) => {
  await signIn(page);
  await page.goto("/games");
  await page.getByRole("searchbox").fill("skrzydlach");
  await expect(page.getByRole("link", { name: "Na skrzydłach" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Carcassonne" })).toBeHidden();
});

test("catalog search finds alternate (Polish) names without diacritics", async ({ page }) => {
  await signIn(page);
  const response = await page.request.get("/api/games/search?q=cudow swiata");
  expect(JSON.stringify(await response.json())).toContain("7 Wonders");
});

test("a game without BGG can be added by hand", async ({ page }, info) => {
  await signIn(page);
  await page.goto("/games/add/manual");
  const name = `Domowa gra ${info.project.name}`;
  await page.getByLabel("Nazwa").fill(name);
  await page.getByRole("button", { name: "Zapisz grę" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
});
