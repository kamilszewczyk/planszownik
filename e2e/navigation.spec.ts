import { expect, test } from "@playwright/test";
import { isDesktop, signIn } from "./helpers";

test("navigation fits the screen: side bar on desktop, bottom bar on phones", async ({ page }) => {
  await signIn(page);
  const nav = page.getByRole("navigation", { name: "Główna nawigacja" });
  if (isDesktop(page)) {
    await expect(nav.getByRole("link", { name: "Historia" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Dodaj rozgrywkę" })).toBeHidden();
  } else {
    await expect(nav.getByRole("link", { name: "Dodaj rozgrywkę" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Nowa rozgrywka" })).toBeHidden();
  }
});

test("statistics show records, new games and the dusty shelf", async ({ page }) => {
  await signIn(page);
  await page.goto("/stats?period=all");
  await expect(page.getByRole("heading", { name: "Wieczory i rekordy" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kurz na półce" })).toBeVisible();
  await expect(page.getByText("Najdłuższa partia")).toBeVisible();
});

test("profile lists guests and game tiles show play counts", async ({ page }) => {
  await signIn(page);
  await page.goto("/profile");
  await expect(page.getByText("Gosia").first()).toBeVisible();
  await page.goto("/games");
  await expect(page.getByRole("link", { name: /Carcassonne/ })).toContainText("×");
});
