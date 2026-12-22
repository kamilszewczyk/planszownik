import { and, avg, count, eq, inArray, max, sum } from "drizzle-orm";
import { ChevronLeft, Plus, Timer } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { colorFor, initials } from "@/components/avatar";
import { PageSkeleton } from "@/components/page-skeleton";
import { db } from "@/db";
import { collectionItem, game, play, player } from "@/db/schema";
import { formatMinutes, formatPlayers, plural } from "@/lib/format";
import { gameTitle } from "@/lib/games";
import { getPlayerForUser } from "@/lib/plays";
import { leaderboard, recordScore, scoreAverages } from "@/lib/stats";
import { loadStatPlays } from "@/lib/stats-data";
import { requireApprovedUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { startPlayAction } from "../../plays/timer-actions";
import { CollectionToggle } from "./collection-toggle";

export const metadata: Metadata = { title: "Gra · Planszownik" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Warsaw",
});
const shortDate = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "Europe/Warsaw" });

async function GameContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const user = await requireApprovedUser();

  const [g, owned, [stats]] = await Promise.all([
    db.query.game.findFirst({ where: eq(game.id, id) }),
    db.query.collectionItem.findFirst({
      where: and(eq(collectionItem.gameId, id), eq(collectionItem.userId, user.id)),
      columns: { gameId: true },
    }),
    db
      .select({
        plays: count(),
        lastPlayedAt: max(play.playedAt),
        avgDuration: avg(play.durationMin),
        totalDuration: sum(play.durationMin),
      })
      .from(play)
      .where(and(eq(play.gameId, id), eq(play.status, "finished"))),
  ]);
  if (!g) notFound();

  const [me, gamePlays] = await Promise.all([getPlayerForUser(user.id), loadStatPlays({ gameId: id })]);
  const ranking = leaderboard(gamePlays.filter((p) => p.scoringType !== "cooperative")).slice(0, 6);
  const record = recordScore(gamePlays);
  const averages = scoreAverages(gamePlays);
  const mine = gamePlays.filter((p) => p.participants.some((pp) => pp.playerId === me.id));
  const myWins = mine.filter((p) => p.participants.find((pp) => pp.playerId === me.id)!.isWinner).length;
  const myScores = mine
    .sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime())
    .flatMap((p) => {
      const score = p.participants.find((pp) => pp.playerId === me.id)!.score;
      return score === null ? [] : [score];
    })
    .slice(-10);
  const peopleIds = [...new Set([...ranking.map((r) => r.playerId), ...(record ? [record.playerId] : [])])];
  const people = peopleIds.length
    ? await db.query.player.findMany({
        where: inArray(player.id, peopleIds),
        columns: { id: true, name: true, userId: true },
      })
    : [];
  const nameOf = (playerId: string) => {
    const p = people.find((x) => x.id === playerId);
    return p ? (p.userId ? p.name : `${p.name} (gość)`) : "?";
  };

  const title = gameTitle(g);
  const meta = [
    g.displayName && g.displayName !== g.name ? g.name : null,
    g.year,
    formatPlayers(g.minPlayers, g.maxPlayers),
    g.playingTime ? `${g.playingTime} min` : null,
  ].filter(Boolean);

  const avgDuration = stats.avgDuration ? Number(stats.avgDuration) : null;
  const totalDuration = stats.totalDuration ? Number(stats.totalDuration) : null;

  return (
    // Desktop: cover and actions in a sticky left column, statistics on the right.
    <div className="flex flex-col lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div className="flex flex-col lg:sticky lg:top-10">
        <div className="relative -mx-5 -mt-[calc(env(safe-area-inset-top)+40px)] h-[calc(env(safe-area-inset-top)+230px)] overflow-hidden bg-secondary lg:m-0 lg:aspect-square lg:h-auto lg:rounded-3xl">
          {g.imageUrl ? (
            <>
              <Image
                src={g.imageUrl}
                alt=""
                fill
                priority
                sizes="512px"
                className="scale-110 object-cover opacity-50 blur-2xl"
              />
              <Image
                src={g.imageUrl}
                alt=""
                fill
                priority
                sizes="512px"
                className="object-contain px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-4 lg:p-6"
              />
            </>
          ) : (
            <div
              className={cn(
                "flex size-full items-end p-5 font-heading text-[64px] leading-none font-bold",
                colorFor(g.id),
              )}
            >
              <span aria-hidden="true" className="opacity-90">
                {initials(title)}
              </span>
            </div>
          )}
          <Link
            href="/games"
            aria-label="Wróć"
            className="absolute top-[calc(env(safe-area-inset-top)+12px)] left-3 flex size-11 lg:top-3 items-center justify-center rounded-full bg-background/60 backdrop-blur"
          >
            <ChevronLeft className="size-[22px]" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-5 flex flex-col gap-[22px]">
          <div>
            <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {meta.join(" · ")}
              {g.bggId && (
                <>
                  {meta.length > 0 && " · "}
                  <a
                    href={`https://boardgamegeek.com/boardgame/${g.bggId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-highlight"
                  >
                    BGG #{g.bggId}
                  </a>
                </>
              )}
            </p>
            <CollectionToggle gameId={g.id} owned={Boolean(owned)} />
          </div>

          <div className="flex gap-2.5 lg:flex-col">
            <form action={startPlayAction.bind(null, g.id)} className="flex flex-1 lg:flex-none">
              <button
                type="submit"
                className="flex h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground"
              >
                <Timer className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
                Zacznij partię
              </button>
            </form>
            <Link
              href={`/plays/new?game=${g.id}`}
              className="flex h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border border-border bg-card text-[15px] font-semibold lg:flex-none lg:hover:border-muted-foreground/50"
            >
              <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
              Zapisz wynik
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-[22px] flex flex-col gap-[22px] lg:mt-0">
        <div className="grid grid-cols-2 gap-2.5">
          <StatCard
            label="Rozgrywki"
            value={String(stats.plays)}
            note={stats.lastPlayedAt ? `ostatnia ${dateFormatter.format(stats.lastPlayedAt)}` : "jeszcze nie grana"}
          />
          <StatCard
            label="Twoje wygrane"
            value={mine.length ? `${Math.round((myWins / mine.length) * 100)}%` : "–"}
            note={mine.length ? `${myWins} z ${mine.length}` : "brak rozgrywek"}
            highlight
          />
          <StatCard
            label="Rekord grupy"
            value={record ? String(record.score) : "–"}
            note={record ? `${nameOf(record.playerId)} · ${shortDate.format(record.playedAt)}` : "brak wyników"}
          />
          <StatCard
            label="Średni czas"
            value={avgDuration ? formatMinutes(avgDuration) : "–"}
            note={
              totalDuration
                ? `łącznie ${formatMinutes(totalDuration)}`
                : g.playingTime
                  ? `wg BGG ${g.playingTime} min`
                  : ""
            }
          />
          {averages.winner !== null && (
            <>
              <StatCard label="Średni wynik zwycięzcy" value={String(averages.winner)} note="tyle zwykle wygrywa" />
              <StatCard label="Średni wynik" value={String(averages.everyone ?? "–")} note="wszystkich graczy" />
            </>
          )}
        </div>

        {ranking.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="font-heading text-xl font-semibold">Ranking w tej grze</h2>
            {ranking.map((r) => {
              const rate = r.wins / r.plays;
              return (
                <div key={r.playerId} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">{nameOf(r.playerId)}</span>
                    <span className="text-muted-foreground">
                      {r.wins} {plural(r.wins, "wygrana", "wygrane", "wygranych")} · {r.plays}{" "}
                      {plural(r.plays, "gra", "gry", "gier")}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn("h-full rounded-full", r.playerId === me.id ? "bg-primary" : "bg-chart-2")}
                      style={{ width: `${Math.max(2, rate * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {myScores.length >= 2 && <ScoreTrend scores={myScores} />}

        {stats.plays > 0 && (
          <Link href={`/plays?game=${g.id}`} className="text-center text-sm font-semibold text-highlight">
            Wszystkie rozgrywki tej gry
          </Link>
        )}

        {stats.plays === 0 && (
          <p className="rounded-2xl border border-dashed border-border px-5 py-6 text-center text-sm text-muted-foreground">
            Po pierwszych rozgrywkach zobaczysz tu ranking graczy i swoje wyniki.
          </p>
        )}
      </div>
    </div>
  );
}

function ScoreTrend({ scores }: { scores: number[] }) {
  const W = 320;
  const H = 96;
  const PAD = 8;
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const span = max - min || 1;
  const points = scores.map((s, i) => [
    PAD + (i * (W - 2 * PAD)) / (scores.length - 1),
    H - PAD - ((s - min) * (H - 2 * PAD)) / span,
  ]);
  const average = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const last = points[points.length - 1];

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-heading text-xl font-semibold">Twoje wyniki</h2>
        <span className="text-[13px] text-muted-foreground">średnio {average} pkt</span>
      </div>
      <div className="rounded-2xl border border-border bg-card px-3.5 pt-3.5 pb-2.5">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-24 w-full"
          role="img"
          aria-label={`Twoje wyniki w ostatnich ${scores.length} rozgrywkach: od ${min} do ${max} punktów, ostatni ${scores.at(-1)}`}
        >
          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={points.map((p) => p.join(",")).join(" ")}
          />
          <circle cx={last[0]} cy={last[1]} r="5" fill="var(--primary)" />
        </svg>
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>{scores.length} gier temu</span>
          <span>ostatnio: {scores.at(-1)}</span>
        </div>
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  note,
  highlight,
}: {
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3.5">
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className={cn("mt-0.5 font-heading text-[28px] font-bold", highlight && "text-highlight")}>{value}</div>
      <div className="text-xs text-muted-foreground">{note}</div>
    </div>
  );
}

export default function GamePage({ params }: PageProps<"/games/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GameContent params={params} />
    </Suspense>
  );
}
