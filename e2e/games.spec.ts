import { expect, test } from "@playwright/test";
import type { GameSearchResponse } from "../src/lib/game-search";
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

test("a game found on BoardGameGeek is added to the collection", async ({ page }) => {
  // Search results are stubbed, so the test does not depend on BGG. Brass is already in the
  // seeded catalog, so adding it does not call BGG either; the rest of the flow is real.
  const stub: GameSearchResponse = {
    kind: "name",
    catalog: [],
    bggError: false,
    bgg: [
      {
        bggId: 224517,
        matchedName: "Brass: Birmingham",
        primaryName: "Brass: Birmingham",
        year: 2018,
        isExpansion: false,
        thumbnailUrl: null,
      },
    ],
  };
  await page.route("**/api/games/search?*", (route) => route.fulfill({ json: stub }));

  await signIn(page, "member");
  await page.goto("/games/add");
  await page.getByPlaceholder("np. Na skrzydłach").fill("brass");
  await page.getByRole("button", { name: "Dodaj Brass: Birmingham do kolekcji" }).click();
  await expect(page.getByText("Dodana")).toBeVisible();

  await page.goto("/games");
  await page.getByRole("tab", { name: /Moja kolekcja/ }).click();
  await expect(page.getByRole("link", { name: "Brass: Birmingham" })).toBeVisible();
});
