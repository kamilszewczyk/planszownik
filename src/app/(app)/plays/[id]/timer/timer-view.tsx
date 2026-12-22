"use client";

import { ChevronDown, Plus, X } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { formatClock, useElapsed } from "@/components/use-elapsed";
import { formatDuration } from "@/lib/format";
import type { PlayerOption } from "@/lib/plays";
import { cn } from "@/lib/utils";
import { GameThumb } from "../../form/game-picker";
import { cancelTimerAction, pauseTimerAction, resumeTimerAction, setTablePlayersAction } from "../../timer-actions";

const timeFormatter = new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });

const RADIUS = 120;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function TimerView({
  playId,
  game,
  startedAt,
  pausedAt,
  pausedSeconds,
  atTable,
  players,
}: {
  playId: string;
  game: { id: string; title: string; thumbnailUrl: string | null; playingTime: number | null };
  startedAt: string;
  pausedAt: string | null;
  pausedSeconds: number;
  atTable: string[];
  players: PlayerOption[];
}) {
  const elapsed = useElapsed(startedAt, pausedAt, pausedSeconds);
  const [pending, startTransition] = useTransition();
  const [table, setTable] = useOptimistic(atTable);
  const [adding, setAdding] = useState(false);
  const paused = pausedAt !== null;

  const typical = game.playingTime ? game.playingTime * 60 : null;
  const ratio = typical ? elapsed / typical : null;
  const byId = new Map(players.map((p) => [p.id, p]));
  const others = players.filter((p) => !table.includes(p.id));

  function updateTable(next: string[]) {
    startTransition(async () => {
      setTable(next);
      await setTablePlayersAction(playId, next);
    });
  }

  return (
    <div className="flex min-h-[calc(100dvh-env(safe-area-inset-top)-160px)] flex-col gap-5">
      <header className="flex items-center justify-between">
        <span className={cn("flex items-center gap-2 text-sm font-semibold", paused ? "text-muted-foreground" : "text-highlight")}>
          <span className={cn("size-2 rounded-full", paused ? "bg-muted-foreground" : "animate-pulse bg-primary")} />
          {paused ? "Pauza" : "Trwa partia"}
        </span>
        <Link href="/" aria-label="Zwiń do paska" className="-mr-2.5 flex size-11 items-center justify-center">
          <ChevronDown className="size-6" aria-hidden="true" />
        </Link>
      </header>

      <Link href={`/games/${game.id}`} className="flex items-center gap-3">
        <GameThumb game={{ id: game.id, title: game.title, thumbnailUrl: game.thumbnailUrl }} />
        <span className="min-w-0">
          <span className="block truncate font-heading text-[22px] font-bold">{game.title}</span>
          <span className="block text-[13px] text-muted-foreground">
            Start {timeFormatter.format(new Date(startedAt))}
            {game.playingTime ? ` · zwykle ok. ${formatDuration(game.playingTime)}` : ""}
          </span>
        </span>
      </Link>

      <div className="relative size-[260px] self-center">
        <svg viewBox="0 0 260 260" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="130" cy="130" r={RADIUS} fill="none" stroke="var(--secondary)" strokeWidth="12" />
          {ratio !== null && (
            <circle
              cx="130"
              cy="130"
              r={RADIUS}
              fill="none"
              stroke={ratio > 1 ? "var(--destructive)" : "var(--primary)"}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - Math.min(ratio, 1))}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <div role="timer" suppressHydrationWarning className="font-heading text-[52px] font-bold tracking-tight tabular-nums">
            {formatClock(elapsed)}
          </div>
          {ratio !== null && (
            <div suppressHydrationWarning className="text-[13px] text-muted-foreground">
              {Math.round(ratio * 100)}% typowego czasu
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="text-[13px] text-muted-foreground">Przy stole</div>
        <div className="flex flex-wrap gap-2">
          {table.map((id) => {
            const p = byId.get(id);
            if (!p) return null;
            return (
              <span key={id} className="flex h-9 items-center gap-1 rounded-full bg-secondary pr-1 pl-3 text-sm font-medium">
                {p.name}
                {p.isGuest && " (gość)"}
                {table.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Usuń ${p.name}`}
                    onClick={() => updateTable(table.filter((t) => t !== id))}
                    className="flex size-7 items-center justify-center text-muted-foreground"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </span>
            );
          })}
          {others.length > 0 && (
            <button
              type="button"
              aria-expanded={adding}
              onClick={() => setAdding((v) => !v)}
              className="flex h-9 items-center gap-1 rounded-full border border-dashed border-muted-foreground/50 px-3 text-sm font-semibold text-highlight"
            >
              <Plus className="size-4" aria-hidden="true" />
              Dodaj
            </button>
          )}
        </div>
        {adding && (
          <div className="flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2">
            {others.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updateTable([...table, p.id])}
                className="h-9 rounded-full bg-secondary px-3 text-sm font-medium"
              >
                + {p.name}
                {p.isGuest && " (gość)"}
              </button>
            ))}
            <p className="w-full px-1 pt-1 text-xs text-muted-foreground">Nowych gości dodasz przy wpisywaniu wyników.</p>
          </div>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-2.5">
        <div className="grid grid-cols-[1fr_2fr] gap-2.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => (paused ? resumeTimerAction(playId) : pauseTimerAction(playId)))}
            className="h-14 rounded-2xl border border-border bg-card text-base font-semibold disabled:opacity-60"
          >
            {paused ? "Wznów" : "Pauza"}
          </button>
          <Link
            href={`/plays/${playId}/edit`}
            className="flex h-14 items-center justify-center rounded-2xl bg-primary text-base font-semibold text-primary-foreground"
          >
            Koniec, wpisz wyniki
          </Link>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm("Anulować partię? Czas i gracze przy stole nie zostaną zapisani."))
              startTransition(() => cancelTimerAction(playId));
          }}
          className="h-11 text-sm font-medium text-muted-foreground"
        >
          Anuluj partię
        </button>
      </div>
    </div>
  );
}
