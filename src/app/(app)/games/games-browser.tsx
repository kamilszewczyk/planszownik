"use client";

import { normalizeText } from "@/lib/text";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { GameCover } from "@/components/game-cover";
import type { GameListItem } from "@/lib/games";
import { cn } from "@/lib/utils";

type Tab = "collection" | "catalog" | "dusty";

export function GamesBrowser({ games, dustyIds }: { games: GameListItem[]; dustyIds: string[] }) {
  const owned = games.filter((g) => g.inCollection);
  const byId = new Map(games.map((g) => [g.id, g]));
  // Never played first, then the longest forgotten.
  const dusty = dustyIds.flatMap((id) => byId.get(id) ?? []);
  const [tab, setTab] = useState<Tab>(owned.length > 0 ? "collection" : "catalog");
  const [query, setQuery] = useState("");

  const source = tab === "collection" ? owned : tab === "dusty" ? dusty : games;
  const q = normalizeText(query.trim());
  const visible = q ? source.filter((g) => normalizeText(`${g.displayName ?? ""} ${g.name}`).includes(q)) : source;

  const tabs: { id: Tab; label: string; count: number; title: string }[] = [
    { id: "collection", label: "Kolekcja", count: owned.length, title: "Moja kolekcja" },
    { id: "catalog", label: "Katalog", count: games.length, title: "Katalog grupy" },
    { id: "dusty", label: "Kurz", count: dusty.length, title: "Kurz na półce" },
  ];

  return (
    <>
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6">
        <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-border bg-card px-3.5">
          <Search className="size-[18px] text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Szukaj w grach</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === "catalog" ? "Szukaj w katalogu" : "Szukaj w kolekcji"}
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
        </label>

        <div role="tablist" aria-label="Zakres" className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-label={`${t.title}: ${t.count}`}
              title={t.title}
              onClick={() => setTab(t.id)}
              className={cn(
                "h-10 rounded-[10px] text-sm",
                tab === t.id ? "bg-accent font-semibold text-foreground" : "font-medium text-muted-foreground",
              )}
            >
              {t.label} · {t.count}
            </button>
          ))}
        </div>
      </div>

      {tab === "dusty" && dusty.length > 0 && (
        <p className="-mt-1 text-sm text-muted-foreground">
          Gry z twojej kolekcji nieruszane od pół roku albo jeszcze niegrane. Najdłużej czekające na początku.
        </p>
      )}

      {visible.length === 0 ? (
        <EmptyState tab={tab} filtered={q.length > 0} />
      ) : (
        <ul className="mt-1 grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-5 lg:gap-x-5 lg:gap-y-6 xl:grid-cols-6">
          {visible.map((g) => {
            const title = g.displayName ?? g.name;
            return (
              <li key={g.id}>
                <Link href={`/games/${g.id}`} className="group flex flex-col gap-1.5">
                  <div className="relative">
                    <GameCover
                      title={title}
                      seed={g.id}
                      src={g.imageUrl}
                      sizes="(max-width: 512px) 33vw, 200px"
                      className="aspect-square rounded-2xl bg-card transition-opacity group-hover:opacity-85"
                      initialsClassName="text-[22px]"
                    />
                    {g.playCount > 0 && (
                      <span className="absolute top-2 right-2 rounded-full bg-background/80 px-1.5 py-0.5 text-[11px] font-semibold">
                        {g.playCount}×
                      </span>
                    )}
                  </div>
                  <span className="line-clamp-2 text-[13px] leading-tight font-semibold lg:text-sm">{title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function EmptyState({ tab, filtered }: { tab: Tab; filtered: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
      <p className="font-semibold">
        {filtered
          ? "Nic nie pasuje do wyszukiwania"
          : tab === "dusty"
            ? "Na półce nie ma kurzu"
            : tab === "collection"
              ? "Twoja kolekcja jest pusta"
              : "Katalog jest pusty"}
      </p>
      {!filtered && tab === "dusty" && (
        <p className="text-sm text-muted-foreground">Wszystkie gry z kolekcji były grane w ostatnich 6 miesiącach.</p>
      )}
      {!filtered && tab !== "dusty" && (
        <p className="text-sm text-muted-foreground">
          Dodaj pierwszą grę: wyszukaj ją po nazwie albo wklej link z BoardGameGeek.
        </p>
      )}
      {!filtered && tab !== "dusty" && (
        <Link href="/games/add" className="mt-1 text-sm font-semibold text-highlight">
          Dodaj grę
        </Link>
      )}
    </div>
  );
}
