"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";

type Option = { id: string; label: string };
type Value = { game: string; player: string; year: string };

export function HistoryFilters({
  games,
  players,
  years,
  value,
}: {
  games: Option[];
  players: Option[];
  years: number[];
  value: Value;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  function update(key: keyof Value, next: string) {
    const params = new URLSearchParams(Object.entries({ ...value, [key]: next }).filter(([, v]) => v));
    startTransition(() => router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false }));
  }

  const selectClass = (active: boolean) =>
    cn(
      "h-10 min-w-0 rounded-full border px-3 text-[13px] font-medium",
      active ? "border-primary bg-win-surface text-highlight" : "border-border bg-card text-foreground",
    );

  return (
    <div className={cn("grid grid-cols-[1fr_1fr_auto] gap-2 transition-opacity lg:max-w-2xl", pending && "opacity-60")}>
      <label className="contents">
        <span className="sr-only">Gra</span>
        <select value={value.game} onChange={(e) => update("game", e.target.value)} className={selectClass(!!value.game)}>
          <option value="">Wszystkie gry</option>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </label>
      <label className="contents">
        <span className="sr-only">Gracz</span>
        <select value={value.player} onChange={(e) => update("player", e.target.value)} className={selectClass(!!value.player)}>
          <option value="">Wszyscy gracze</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className="contents">
        <span className="sr-only">Rok</span>
        <select value={value.year} onChange={(e) => update("year", e.target.value)} className={selectClass(!!value.year)}>
          <option value="">Cały czas</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
