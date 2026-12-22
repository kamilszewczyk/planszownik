import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { NightListItem } from "@/components/night-list-item";
import { PlayListItem } from "@/components/play-list-item";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { play } from "@/db/schema";
import { plural } from "@/lib/format";
import { groupByNight } from "@/lib/night-groups";
import { countPlays, listPlays, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";
import { HistoryFilters } from "./history-filters";

export const metadata: Metadata = { title: "Historia · Planszownik" };

// History loads in pages, so years of plays stay quick to render.
const PAGE_SIZE = 50;

const monthFormatter = new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric", timeZone: "Europe/Warsaw" });

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function HistoryContent({ searchParams }: { searchParams: SearchParams }) {
  await requireApprovedUser();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const gameId = one(params.game);
  const playerId = one(params.player);
  const year = Number(one(params.year));
  const pages = Math.min(Math.max(1, Number(one(params.pages)) || 1), 100);

  const filters = {
    gameId: gameId && UUID_RE.test(gameId) ? gameId : undefined,
    playerId: playerId && UUID_RE.test(playerId) ? playerId : undefined,
    year: Number.isInteger(year) && year > 1990 && year < 2200 ? year : undefined,
  };

  const [plays, total, games, players, years] = await Promise.all([
    listPlays({ ...filters, limit: pages * PAGE_SIZE }),
    countPlays(filters),
    db.query.game.findMany({ columns: { id: true, name: true, displayName: true } }),
    db.query.player.findMany({ columns: { id: true, name: true, userId: true } }),
    db.execute<{ year: number }>(
      sql`select distinct extract(year from ${play.playedAt} at time zone 'Europe/Warsaw')::int as year
          from ${play} where ${play.status} = 'finished' order by 1 desc`,
    ),
  ]);

  const moreParams = new URLSearchParams({ pages: String(pages + 1) });
  if (filters.gameId) moreParams.set("game", filters.gameId);
  if (filters.playerId) moreParams.set("player", filters.playerId);
  if (filters.year) moreParams.set("year", String(filters.year));

  const now = new Date();
  const groups: { label: string; plays: typeof plays }[] = [];
  for (const p of plays) {
    const label = monthFormatter.format(p.playedAt);
    const last = groups.at(-1);
    if (last?.label === label) last.plays.push(p);
    else groups.push({ label, plays: [p] });
  }

  return (
    <>
      <p className="-mt-3 text-sm text-muted-foreground">
        {total} {plural(total, "rozgrywka", "rozgrywki", "rozgrywek")}
      </p>
      <HistoryFilters
        games={games
          .map((g) => ({ id: g.id, label: g.displayName ?? g.name }))
          .sort((a, b) => a.label.localeCompare(b.label, "pl"))}
        players={players
          .map((p) => ({ id: p.id, label: p.userId ? p.name : `${p.name} (gość)` }))
          .sort((a, b) => a.label.localeCompare(b.label, "pl"))}
        years={years.rows.map((r) => r.year)}
        value={{
          game: filters.gameId ?? "",
          player: filters.playerId ?? "",
          year: filters.year ? String(filters.year) : "",
        }}
      />
      {groups.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
          <p className="font-semibold">Brak rozgrywek</p>
          <p className="mt-1 text-sm text-muted-foreground">
            <Link href="/plays/new" className="font-semibold text-highlight">
              Zapisz pierwszą rozgrywkę
            </Link>
          </p>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.label} className="flex flex-col gap-2.5">
          <h2 className="font-heading text-lg font-semibold first-letter:uppercase">{g.label}</h2>
          <div className="grid gap-2.5 lg:grid-cols-2 lg:items-start lg:gap-4">
            {groupByNight(g.plays).map((item) =>
              item.kind === "night" ? (
                <NightListItem key={item.nightId} nightId={item.nightId} plays={item.plays} now={now} />
              ) : (
                <PlayListItem key={item.play.id} play={item.play} now={now} />
              ),
            )}
          </div>
        </section>
      ))}
      {total > plays.length && (
        <Link
          href={`/plays?${moreParams}`}
          scroll={false}
          replace
          className="flex h-12 items-center justify-center rounded-2xl border border-border bg-card text-sm font-semibold hover:border-muted-foreground/50"
        >
          Pokaż starsze
        </Link>
      )}
    </>
  );
}

export default function HistoryPage({ searchParams }: PageProps<"/plays">) {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-2">
        <Link href="/" aria-label="Wróć" className="-ml-2.5 flex size-11 items-center justify-center">
          <ChevronLeft className="size-6" aria-hidden="true" />
        </Link>
        <h1 className="font-heading text-[28px] font-bold tracking-tight">Historia</h1>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <HistoryContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
