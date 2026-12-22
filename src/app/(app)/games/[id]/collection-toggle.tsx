"use client";

import { Check, Plus } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { cn } from "@/lib/utils";
import { setInCollectionAction } from "../actions";

export function CollectionToggle({ gameId, owned }: { gameId: string; owned: boolean }) {
  const [optimisticOwned, setOptimisticOwned] = useOptimistic(owned);
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-pressed={optimisticOwned}
      onClick={() =>
        startTransition(async () => {
          setOptimisticOwned(!optimisticOwned);
          await setInCollectionAction(gameId, !optimisticOwned);
        })
      }
      className={cn(
        "mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[13px] font-semibold",
        optimisticOwned ? "text-chart-2" : "text-muted-foreground",
      )}
    >
      {optimisticOwned ? (
        <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
      ) : (
        <Plus className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
      )}
      {optimisticOwned ? "W kolekcji" : "Dodaj do kolekcji"}
    </button>
  );
}
