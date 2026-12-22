import type { Page } from "@playwright/test";

export type DevAccount = "admin" | "member" | "pending";

/** Signs in as a seeded test account (dev mode only). */
export async function signIn(page: Page, as: DevAccount = "admin") {
  await page.goto(`/api/dev/login?as=${as}`);
}

export const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;
