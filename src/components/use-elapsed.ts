"use client";

import { useEffect, useState } from "react";

/** Live timer value in seconds, derived from the stored start/pause state and a ticking clock. */
export function useElapsed(startedAt: string, pausedAt: string | null, pausedSeconds: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (pausedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pausedAt]);

  const end = pausedAt ? new Date(pausedAt).getTime() : now;
  return Math.max(0, Math.floor((end - new Date(startedAt).getTime()) / 1000) - pausedSeconds);
}

export function formatClock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}
