"use client";

import { CalendarDays } from "lucide-react";
import { useRef } from "react";

const label = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("pl-PL", { weekday: "short", timeZone: "UTC" });

function describe(day: string, today: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const yesterday = new Date(new Date(`${today}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
  const prefix = day === today ? "Dziś" : day === yesterday ? "Wczoraj" : weekday.format(date);
  const text = `${prefix}, ${label.format(date)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Native date picker (opens the phone's calendar) behind a friendly "Dziś, 21 gru" button. */
export function DateField({ value, today, onChange }: { value: string; today: string; onChange: (day: string) => void }) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="play-date" className="text-[13px] text-muted-foreground">
        Data
      </label>
      <div className="relative">
        <button
          type="button"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => input.current?.showPicker?.()}
          className="flex h-[58px] w-full items-center gap-2.5 rounded-2xl border border-border bg-card px-3.5 text-left text-base font-semibold"
        >
          <CalendarDays className="size-5 text-highlight" aria-hidden="true" />
          {describe(value, today)}
        </button>
        {/* Invisible native input on top keeps the calendar accessible and tappable on every phone. */}
        <input
          ref={input}
          id="play-date"
          type="date"
          required
          max={today}
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
