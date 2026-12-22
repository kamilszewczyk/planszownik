"use client";

import { useTransition } from "react";
import { detachPlayAction } from "../../nights/actions";

export function DetachNightButton({ playId }: { playId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm("Odłączyć tę partię od wieczoru?")) startTransition(() => detachPlayAction(playId));
      }}
      className="shrink-0 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60"
    >
      Odłącz od wieczoru
    </button>
  );
}
