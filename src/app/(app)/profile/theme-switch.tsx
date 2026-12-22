"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { applyTheme, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "dark", label: "Ciemny" },
  { value: "light", label: "Jasny" },
  { value: "system", label: "Systemowy" },
];

function readPreference(): ThemePreference {
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "light" || stored === "system" ? stored : "dark";
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

export function ThemeSwitch() {
  const stored = useSyncExternalStore(subscribe, readPreference, () => "dark" as const);
  const [preference, setPreference] = useState<ThemePreference | null>(null);
  const current = preference ?? stored;

  // Follow the OS setting live while "Systemowy" is chosen.
  useEffect(() => {
    if (current !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [current]);

  return (
    <div role="radiogroup" aria-label="Motyw" className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={current === o.value}
          onClick={() => {
            localStorage.setItem(THEME_STORAGE_KEY, o.value);
            setPreference(o.value);
            applyTheme(o.value);
          }}
          className={cn(
            "h-11 rounded-[10px] text-sm",
            current === o.value ? "bg-accent font-semibold" : "font-medium text-muted-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
