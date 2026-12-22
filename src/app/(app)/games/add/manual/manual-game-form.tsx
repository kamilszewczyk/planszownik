"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ScoringType } from "@/db/schema";
import { cn } from "@/lib/utils";
import { createManualGameAction, type ManualGameState } from "../../actions";

const fieldLabel = "text-[13px] text-muted-foreground";
const inputClass =
  "h-[50px] rounded-xl border border-border bg-card px-3.5 text-base font-medium outline-none focus:border-primary";

const SCORING: { value: ScoringType; label: string }[] = [
  { value: "points", label: "Punkty" },
  { value: "win_lose", label: "Kto wygrał" },
  { value: "cooperative", label: "Kooperacja" },
];

function ManualGameFormInner() {
  const [state, formAction, pending] = useActionState<ManualGameState, FormData>(createManualGameAction, {});
  const values = state.values ?? {};
  const [scoring, setScoring] = useState<ScoringType>((values.scoringType as ScoringType) ?? "points");

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-[18px]">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className={fieldLabel}>
          Nazwa
        </label>
        <input id="name" name="name" required maxLength={120} defaultValue={values.name} className={inputClass} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="minPlayers" className={fieldLabel}>
            Graczy od
          </label>
          <input
            id="minPlayers"
            name="minPlayers"
            inputMode="numeric"
            pattern="[0-9]*"
            defaultValue={values.minPlayers}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="maxPlayers" className={fieldLabel}>
            do
          </label>
          <input
            id="maxPlayers"
            name="maxPlayers"
            inputMode="numeric"
            pattern="[0-9]*"
            defaultValue={values.maxPlayers}
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="playingTime" className={fieldLabel}>
          Typowy czas gry (min)
        </label>
        <input
          id="playingTime"
          name="playingTime"
          inputMode="numeric"
          pattern="[0-9]*"
          defaultValue={values.playingTime}
          className={inputClass}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={cn(fieldLabel, "mb-2")}>Jak liczy się wynik</legend>
        <input type="hidden" name="scoringType" value={scoring} />
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1">
          {SCORING.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={scoring === s.value}
              onClick={() => setScoring(s.value)}
              className={cn(
                "h-11 rounded-[10px] text-[13px]",
                scoring === s.value ? "bg-accent font-semibold" : "font-medium text-muted-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex min-h-11 items-center gap-3 text-[15px]">
        <input type="checkbox" name="addToCollection" defaultChecked className="size-[22px] accent-primary" />
        Mam tę grę (dodaj do mojej kolekcji)
      </label>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" size="xl" disabled={pending} className="mt-auto">
        {pending ? "Zapisuję…" : "Zapisz grę"}
      </Button>
    </form>
  );
}

/** Fresh form on every new visit (Next.js keeps visited pages mounted). */
export function ManualGameForm() {
  const { bfcacheId } = useRouter();
  return <ManualGameFormInner key={bfcacheId} />;
}
