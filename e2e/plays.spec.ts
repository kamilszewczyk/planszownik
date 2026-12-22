import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./helpers";

async function openNewPlay(page: Page, game: string) {
  await page.goto("/games");
  await page.getByRole("tab", { name: /Katalog grupy/ }).click();
  await page.getByRole("link", { name: game }).click();
  await page.getByRole("link", { name: "Zapisz wynik" }).click();
  await expect(page.getByRole("heading", { name: "Nowa rozgrywka" })).toBeVisible();
}

async function addGuest(page: Page, name: string) {
  await page.getByRole("button", { name: "Nowy gość" }).click();
  await page.getByPlaceholder("Imię gościa").fill(name);
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
}

test("a play with a guest is saved, scored and grouped into a game night", async ({ page }, info) => {
  const guest = `Zenek ${info.project.name}`;
  await signIn(page);

  await openNewPlay(page, "Azul");
  await addGuest(page, guest);
  await page.getByLabel("Wynik: Kamil").fill("80");
  await page.getByLabel(`Wynik: ${guest}`).fill("95");
  await page.getByRole("button", { name: "Zapisz rozgrywkę" }).click();
  await expect(page).toHaveURL(/\/plays\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Zwycięzca")).toBeVisible();

  // Second play the same day: the form starts empty, the guest is reused, and both form a night.
  await openNewPlay(page, "Splendor");
  await expect(page.getByLabel(`Wynik: ${guest}`)).toHaveCount(0);
  await addGuest(page, guest.toUpperCase());
  await expect(page.getByLabel(`Wynik: ${guest}`)).toHaveCount(1);
  await page.getByLabel("Wynik: Kamil").fill("15");
  await page.getByLabel(`Wynik: ${guest}`).fill("12");
  await page.getByRole("button", { name: "Zapisz rozgrywkę" }).click();
  await expect(page).toHaveURL(/\/plays\/[0-9a-f-]{36}$/);

  await page.getByRole("link", { name: /Część wieczoru gier/ }).click();
  await expect(page.getByRole("heading", { name: "Wieczór gier" })).toBeVisible();
  // Every project's plays share the admin, so they may all land in the same night.
  const mine = page.getByRole("link").filter({ hasText: guest });
  await expect(mine.filter({ hasText: "Azul" })).toBeVisible();
  await expect(mine.filter({ hasText: "Splendor" })).toBeVisible();

  // One guest, not two.
  const backup = await (await page.request.get("/api/export?format=json")).json();
  const named = backup.players.filter((p: { name: string }) => p.name.toLowerCase() === guest.toLowerCase());
  expect(named).toHaveLength(1);

  const csv = await (await page.request.get("/api/export?format=csv")).text();
  expect(csv).toContain(`Splendor,148228`);
  expect(csv).toContain(guest);
});

test("the timer pauses and hands over to the result form", async ({ page }) => {
  await signIn(page, "member");
  await page.goto("/games");
  await page.getByRole("tab", { name: /Katalog grupy/ }).click();
  await page.getByRole("link", { name: "Kaskadia" }).click();
  await page.getByRole("button", { name: "Zacznij partię" }).click();
  await expect(page).toHaveURL(/\/timer$/);
  await page.getByRole("button", { name: "Pauza" }).click();
  await expect(page.getByRole("button", { name: "Wznów" })).toBeVisible();
  await page.getByRole("button", { name: "Wznów" }).click();
  await page.getByRole("link", { name: "Koniec, wpisz wyniki" }).click();
  await expect(page.getByRole("heading", { name: "Wyniki partii" })).toBeVisible();
  await page.getByLabel("Wynik: Ola").fill("70");
  await page.getByRole("button", { name: "Zapisz rozgrywkę" }).click();
  await expect(page).toHaveURL(/\/plays\/[0-9a-f-]{36}$/);
});
