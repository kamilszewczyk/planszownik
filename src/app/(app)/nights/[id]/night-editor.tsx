"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateNightAction } from "../actions";

/** Where we played and a note for the whole evening. */
export function NightEditor({ nightId, location, notes }: { nightId: string; location: string; notes: string }) {
  const [values, setValues] = useState({ location, notes });
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = values.location !== location || values.notes !== notes;

  return (
    <form
      className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await updateNightAction(nightId, values);
          setMessage(result.error ?? "Zapisano.");
        });
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Gdzie graliście
        <input
          value={values.location}
          onChange={(e) => setValues({ ...values, location: e.target.value })}
          maxLength={80}
          placeholder="np. u Oli"
          className="h-11 rounded-xl border border-border bg-background px-3 text-base font-normal outline-none focus:border-primary"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Notatka
        <textarea
          value={values.notes}
          onChange={(e) => setValues({ ...values, notes: e.target.value })}
          maxLength={2000}
          rows={3}
          placeholder="Co się działo tego wieczoru?"
          className="rounded-xl border border-border bg-background px-3 py-2.5 text-base font-normal outline-none focus:border-primary"
        />
      </label>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {message}
        </span>
        <Button type="submit" disabled={!dirty || pending} className="h-10 rounded-xl px-4 font-semibold">
          {pending ? "Zapisuję…" : "Zapisz"}
        </Button>
      </div>
    </form>
  );
}
