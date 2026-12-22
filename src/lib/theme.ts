// Theme preference (dark / light / system), stored in localStorage and applied before first paint.

export type ThemePreference = "dark" | "light" | "system";
export const THEME_STORAGE_KEY = "theme";
export const THEME_COLORS = { dark: "#16120e", light: "#faf6ef" } as const;

/** Runs inline in <head>, so it must not depend on anything else. */
export const themeInitScript = `(function(){try{
var p=localStorage.getItem("${THEME_STORAGE_KEY}")||"dark";
var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";
var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",d?"${THEME_COLORS.dark}":"${THEME_COLORS.light}");
}catch(e){}})();`;

export function applyTheme(preference: ThemePreference) {
  const dark =
    preference === "dark" || (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? THEME_COLORS.dark : THEME_COLORS.light);
}

/** Keeps Chrome's install prompt (fired once, early) for the "Zainstaluj" button in the profile. */
export const installPromptScript = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;});`;
