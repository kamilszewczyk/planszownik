"use client";

import { Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { colorFor, initials } from "@/components/avatar";
import { formatPlayers } from "@/lib/format";
import type { PlayFormGame } from "@/lib/plays";
import { cn } from "@/lib/utils";

const sectionLabel = "text-[13px] font-semibold tracking-[0.06em] text-muted-foreground uppercase";

function normalize(text: string) {
  return text.toLocaleLowerCase("pl").replace(/ł/g, "l").normalize("NFKD").replace(/\p{Diacritic}/gu, "");
}

export function GameThumb({ game, className }: { game: Pick<PlayFormGame, "id" | "title" | "thumbnailUrl">; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[11px] font-heading font-bold",
        game.thumbnailUrl ? "bg-secondary" : colorFor(game.id),
        className,
      )}
    >
      {game.thumbnailUrl ? (
        <Image src={game.thumbnailUrl} alt="" fill sizes="64px" className="object-cover" unoptimized />
      ) : (
        initials(game.title)
      )}
    </span>
  );
}

/** Full-screen "W co gracie?" picker. */
export function GamePicker({
  games,
  onPick,
  onClose,
}: {
  games: PlayFormGame[];
  onPick: (game: PlayFormGame) => void;
  onClose?: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = normalize(query.trim());

  const recent = games
    .filter((g) => g.lastPlayedAt)
    .sort((a, b) => b.lastPlayedAt!.getTime() - a.lastPlayedAt!.getTime())
    .slice(0, 4);
  const mine = games.filter((g) => g.inCollection);
  const others = games.filter((g) => !g.inCollection);
  const matches = q ? games.filter((g) => normalize(g.title).includes(q)) : [];

  const row = (g: PlayFormGame) => (
    <button
      key={g.id}
      type="button"
      onClick={() => onPick(g)}
      className="flex min-h-14 items-center gap-3 border-b border-secondary py-1.5 text-left"
    >
      <GameThumb game={g} className="size-10 rounded-[9px] text-sm" />
      <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{g.title}</span>
      <span className="text-[13px] text-muted-foreground">{formatPlayers(g.minPlayers, g.maxPlayers)}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <h1 className="font-heading text-[26px] font-bold tracking-tight">W co gracie?</h1>
        {onClose && (
          <button type="button" aria-label="Zamknij" onClick={onClose} className="-mr-2.5 flex size-11 items-center justify-center">
            <X className="size-6" aria-hidden="true" />
          </button>
        )}
      </header>

      <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-border bg-card px-3.5">
        <Search className="size-[18px] text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Szukaj gry</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Szukaj w kolekcji i katalogu grupy"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </label>

      {q ? (
        <section className="flex flex-col">
          {matches.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Nie ma takiej gry w katalogu grupy.</p>
          ) : (
            matches.map(row)
          )}
        </section>
      ) : (
        <>
          {recent.length > 0 && (
            <section className="flex flex-col gap-2.5">
              <h2 className={sectionLabel}>Ostatnio grane</h2>
              <div className="grid grid-cols-2 gap-2.5">
                {recent.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onPick(g)}
                    className="flex items-center gap-2.5 rounded-2xl border border-border bg-card p-2.5 text-left"
                  >
                    <GameThumb game={g} className="size-10 rounded-[9px] text-sm" />
                    <span className="line-clamp-2 text-[13px] leading-tight font-semibold">{g.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {mine.length > 0 && (
            <section className="flex flex-col">
              <h2 className={cn(sectionLabel, "mb-1")}>Moja kolekcja</h2>
              {mine.map(row)}
            </section>
          )}
          {others.length > 0 && (
            <section className="flex flex-col">
              <h2 className={cn(sectionLabel, "mb-1")}>Reszta katalogu grupy</h2>
              {others.map(row)}
            </section>
          )}
        </>
      )}

      <Link href="/games/add" className="py-2 text-center text-sm font-semibold text-highlight">
        Nie ma na liście? Dodaj nową grę
      </Link>
    </div>
  );
}
