import { test } from "@playwright/test";
import { signIn } from "./helpers";

// Screenshots of the main screens in both themes, for a visual check (saved to e2e/.screenshots).
const SCREENS = ["/", "/games", "/plays", "/stats", "/profile"];

for (const theme of ["dark", "light"] as const) {
  test(`screens in ${theme} theme`, async ({ page }, info) => {
    await signIn(page);
    await page.evaluate((t) => localStorage.setItem("theme", t), theme);
    for (const path of SCREENS) {
      await page.goto(path, { waitUntil: "networkidle" });
      const name = path === "/" ? "home" : path.slice(1);
      await page.screenshot({ path: `e2e/.screenshots/${info.project.name}-${theme}-${name}.png`, fullPage: true });
    }
  });
}
