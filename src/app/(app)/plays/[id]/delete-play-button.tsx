"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deletePlayAction } from "../actions";

export function DeletePlayButton({ playId }: { playId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button variant="destructive" size="xl" className="w-full font-medium" onClick={() => setConfirming(true)}>
        Usuń rozgrywkę
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-destructive/40 p-3">
      <p className="text-sm">Na pewno usunąć? Tej operacji nie da się cofnąć.</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11 rounded-xl" onClick={() => setConfirming(false)} disabled={pending}>
          Anuluj
        </Button>
        <Button
          variant="destructive"
          className="h-11 rounded-xl font-semibold"
          disabled={pending}
          onClick={() => startTransition(() => deletePlayAction(playId))}
        >
          {pending ? "Usuwam…" : "Usuń"}
        </Button>
      </div>
    </div>
  );
}
