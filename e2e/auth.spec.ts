import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("without a session every page leads to login", async ({ page }) => {
  await page.goto("/stats");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Kto dziś wygrał?" })).toBeVisible();
});

test("a pending account waits for approval", async ({ page }) => {
  await signIn(page, "pending");
  await expect(page).toHaveURL(/\/pending$/);
});

test("the admin approves a pending account", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "desktop", "Approval changes data; run it once.");
  await signIn(page, "admin");
  await page.goto("/admin");
  await expect(page.getByText("Nowy Gracz")).toBeVisible();
  await page.getByRole("button", { name: "Akceptuj" }).first().click();
  await expect(page.getByRole("button", { name: "Akceptuj" })).toHaveCount(0);

  const other = await browser.newPage();
  await signIn(other, "pending");
  await expect(other).toHaveURL(/localhost:3000\/$/);
  await other.close();
});
