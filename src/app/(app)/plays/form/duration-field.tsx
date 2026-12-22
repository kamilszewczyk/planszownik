"use client";

import { Minus, Plus } from "lucide-react";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

const STEP = 15;
const MIN = 5;
const MAX = 24 * 60;
export const DURATION_CHIPS = [15, 30, 60, 90, 120, 180];

/** Default duration: the quick-pick closest to the game's typical playing time. */
export function defaultDuration(playingTime: number | null): number {
  if (!playingTime) return 60;
  return DURATION_CHIPS.reduce((best, chip) =>
    Math.abs(chip - playingTime) < Math.abs(best - playingTime) ? chip : best,
  );
}

export function DurationField({ value, onChange }: { value: number; onChange: (minutes: number) => void }) {
  // −/+ snap to the 15-minute grid, so 50 → 45 / 60.
  const down = Math.max(MIN, value % STEP === 0 ? value - STEP : value - (value % STEP));
  const up = Math.min(MAX, value % STEP === 0 ? value + STEP : value + (STEP - (value % STEP)));

  return (
    <div role="group" aria-labelledby="duration-label" className="flex flex-col gap-2">
      <div id="duration-label" className="text-[13px] text-muted-foreground">
        Czas gry
      </div>
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-1.5">
        <button
          type="button"
          aria-label="Odejmij 15 minut"
          disabled={value <= MIN}
          onClick={() => onChange(down)}
          className="flex size-11 items-center justify-center rounded-xl bg-secondary disabled:opacity-40"
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <div aria-live="polite" className="flex-1 text-center font-heading text-[22px] font-bold tabular-nums">
          {formatDuration(value)}
        </div>
        <button
          type="button"
          aria-label="Dodaj 15 minut"
          disabled={value >= MAX}
          onClick={() => onChange(up)}
          className="flex size-11 items-center justify-center rounded-xl bg-secondary disabled:opacity-40"
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {DURATION_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            aria-pressed={value === chip}
            onClick={() => onChange(chip)}
            className={cn(
              "h-9 rounded-full px-3 text-[13px]",
              value === chip ? "bg-primary font-semibold text-primary-foreground" : "bg-secondary font-medium",
            )}
          >
            {formatDuration(chip).replace("1 godz. 30 min", "1,5 godz.")}
          </button>
        ))}
      </div>
    </div>
  );
}
