import { and, eq, inArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GameCover } from "@/components/game-cover";
import { PageSkeleton } from "@/components/page-skeleton";
import { db } from "@/db";
import { col } from "@/db/sql";
import { collectionItem, game, player, playParticipant, user } from "@/db/schema";
import { plural, toDayKey } from "@/lib/format";
import { getPlayerForUser, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";
import {
  chartMonths,
  dustyShelf,
  filterByPeriod,
  headToHead,
  monthlyCounts,
  newGames,
  nightSummary,
  type Period,
  playerRecords,
  summarize,
  topGames,
  weekdayCounts,
} from "@/lib/stats";
import { loadStatPlays } from "@/lib/stats-data";
import { cn } from "@/lib/utils";
import { MoreStats } from "./more-stats";
import { PlayerSelect } from "./player-select";

export const metadata: Metadata = { title: "Statystyki · Planszownik" };

const WARSAW = "Europe/Warsaw";
const monthName = new Intl.DateTimeFormat("pl-PL", { month: "long", timeZone: WARSAW });
const MONTH_LETTERS = ["S", "L", "M", "K", "M", "C", "L", "S", "W", "P", "L", "G"];
const MONTH_NAMES = [
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
  "listopad",
  "grudzień",
];
const WEEKDAYS = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];

// Games listed under "Nowe gry" and "Kurz na półce".
const SHOWN = 6;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function percent(rate: number | null): string {
  return rate === null ? "–" : `${Math.round(rate * 100)}%`;
}

async function StatsContent({ searchParams }: { searchParams: SearchParams }) {
  const current = await requireApprovedUser();
  const params = await searchParams;
  const me = await getPlayerForUser(current.id);
  const periodParam = params.period;
  const period: Period = periodParam === "month" || periodParam === "all" ? periodParam : "year";
  const requested = typeof params.player === "string" && UUID_RE.test(params.player) ? params.player : null;

  // Everyone who can be looked at: accounts of the group and guests that have played.
  const people = await db
    .select({ id: player.id, name: player.name, userId: player.userId })
    .from(player)
    .where(
      sql`${player.userId} in (select ${user.id} from ${user} where ${user.status} = 'approved')
          or exists (select 1 from ${playParticipant} where ${col(playParticipant.playerId)} = ${col(player.id)})`,
    );
  const subject = people.find((p) => p.id === requested) ?? people.find((p) => p.id === me.id) ?? me;
  const isMe = subject.id === me.id;

  const now = new Date();
  const all = await loadStatPlays({ playerId: subject.id });
  const plays = filterByPeriod(all, period, now);
  const summary = summarize(plays, subject.id);
  const months = monthlyCounts(all, subject.id, chartMonths(period, now));
  // First plays of a game per month, shown as dots under the bars.
  const newPerMonth = new Map<string, number>();
  for (const g of newGames(all, all, subject.id)) {
    const month = toDayKey(g.firstPlayedAt).slice(0, 7);
    newPerMonth.set(month, (newPerMonth.get(month) ?? 0) + 1);
  }
  const rivals = headToHead(plays, subject.id).slice(0, 8);
  const top = topGames(plays, subject.id).slice(0, 5);
  const weekdays = weekdayCounts(plays);
  const fresh = period === "all" ? [] : newGames(all, plays, subject.id);
  const owned = subject.userId
    ? await db.query.collectionItem.findMany({
        where: and(eq(collectionItem.userId, subject.userId), eq(collectionItem.status, "owned")),
        columns: { gameId: true },
      })
    : [];
  const shelf = dustyShelf(
    owned.map((o) => o.gameId),
    all,
    subject.id,
    now,
  );
  const records = playerRecords(plays, subject.id);

  const names = new Map(people.map((p) => [p.id, p]));
  const gameIds = [
    ...new Set([
      ...top.map((t) => t.gameId),
      ...fresh.slice(0, SHOWN).map((g) => g.gameId),
      ...shelf.slice(0, SHOWN).map((g) => g.gameId),
      ...[records.longest?.gameId, records.bestScore?.gameId].filter((id): id is string => Boolean(id)),
    ]),
  ];
  const gameRows = gameIds.length ? await db.query.game.findMany({ where: inArray(game.id, gameIds) }) : [];
  const games = new Map(gameRows.map((g) => [g.id, g]));

  const hours = Math.round(summary.minutes / 60);
  const kpis = [
    { value: String(summary.plays), label: plural(summary.plays, "rozgrywka", "rozgrywki", "rozgrywek") },
    { value: percent(summary.winRate), label: `wygranych (${summary.wins})`, className: "text-highlight" },
    { value: String(summary.games), label: plural(summary.games, "gra", "różne gry", "różnych gier") },
    { value: String(summary.hIndex), label: "H-index", className: "text-chart-2" },
    { value: `${hours} h`, label: "przy stole" },
    { value: String(summary.longestWinStreak), label: "najdłuższa seria wygranych" },
  ];

  const tabs: { id: Period; label: string }[] = [
    { id: "month", label: monthName.format(now) },
    { id: "year", label: toDayKey(now).slice(0, 4) },
    { id: "all", label: "Od początku" },
  ];
  const href = (next: Partial<{ period: Period; player: string }>) => {
    const q = new URLSearchParams();
    const nextPeriod = next.period ?? period;
    const nextPlayer = next.player ?? subject.id;
    if (nextPeriod !== "year") q.set("period", nextPeriod);
    if (nextPlayer !== me.id) q.set("player", nextPlayer);
    return q.size ? `/stats?${q}` : "/stats";
  };

  const maxMonth = Math.max(1, ...months.map((m) => m.plays));
  const maxDay = Math.max(1, ...weekdays);
  const busiestDay = weekdays.indexOf(Math.max(...weekdays));
  const chartLabel = months
    .filter((m) => m.plays > 0)
    .map((m) => {
      const fresh = newPerMonth.get(m.month);
      return `${MONTH_NAMES[Number(m.month.slice(5)) - 1]}: ${m.plays}${fresh ? `, nowe gry ${fresh}` : ""}`;
    })
    .join(", ");

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-heading text-[28px] font-bold tracking-tight">Statystyki</h1>
        <PlayerSelect
          value={subject.id}
          options={people
            .map((p) => ({
              id: p.id,
              label: p.id === me.id ? `${p.name} (Ty)` : p.userId ? p.name : `${p.name} (gość)`,
              href: href({ player: p.id }),
            }))
            .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id) || a.label.localeCompare(b.label, "pl"))}
        />
      </header>

      <nav aria-label="Okres" className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1 lg:max-w-md">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={href({ period: t.id })}
            replace
            scroll={false}
            aria-current={period === t.id ? "page" : undefined}
            className={cn(
              "flex h-10 items-center justify-center rounded-[10px] text-sm first-letter:uppercase",
              period === t.id ? "bg-accent font-semibold" : "font-medium text-muted-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {summary.plays === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
          <p className="font-semibold">Brak rozgrywek w tym okresie</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isMe ? "Zapisz rozgrywkę, a statystyki pojawią się tutaj." : "Wybierz inny okres albo gracza."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 lg:grid-cols-6 lg:gap-3">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-2xl border border-border bg-card px-3 py-3">
                <div className={cn("font-heading text-[26px] leading-none font-bold", k.className)}>{k.value}</div>
                <div className="mt-1.5 text-xs leading-tight text-muted-foreground">{k.label}</div>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
            <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2 className="font-heading text-lg font-semibold">Rozgrywki w miesiącu</h2>
                <span className="flex items-center gap-3 text-xs whitespace-nowrap text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-primary" aria-hidden="true" />
                    wygrane
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-chart-2" aria-hidden="true" />
                    nowe gry
                  </span>
                </span>
              </div>
              <div
                role="img"
                aria-label={`Rozgrywki w kolejnych miesiącach (${chartLabel || "brak"})`}
                className="grid h-[170px] grid-cols-12 items-end gap-1.5"
              >
                {months.map((m) => (
                  <div key={m.month} className="flex h-full flex-col justify-end gap-1.5">
                    <div className="flex flex-1 flex-col justify-end">
                      {m.plays > 0 && (
                        <div
                          className="flex flex-col justify-end overflow-hidden rounded-t-md bg-accent"
                          style={{ height: `${(m.plays / maxMonth) * 100}%` }}
                          title={`${m.plays} / ${m.wins} wygranych`}
                        >
                          <div className="bg-primary" style={{ height: `${(m.wins / m.plays) * 100}%` }} />
                        </div>
                      )}
                    </div>
                    <div className="text-center text-[11px] text-muted-foreground">
                      {MONTH_LETTERS[Number(m.month.slice(5)) - 1]}
                    </div>
                    <div className="flex h-4 justify-center">
                      {(newPerMonth.get(m.month) ?? 0) > 0 && (
                        <span
                          className="flex size-4 items-center justify-center rounded-full bg-chart-2 text-[10px] font-bold text-background"
                          title={`Nowe gry: ${newPerMonth.get(m.month)}`}
                        >
                          {newPerMonth.get(m.month)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {rivals.length > 0 && (
              <section className="flex flex-col gap-2">
                <h2 className="font-heading text-xl font-semibold">Bilans z rywalami</h2>
                <table className="w-full text-[15px]">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th scope="col" className="py-2 font-medium">
                        Rywal
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        Wspólne
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        {isMe ? "Ty" : subject.name} : rywal
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rivals.map((r) => {
                      const p = names.get(r.opponentId);
                      return (
                        <tr key={r.opponentId} className="border-t border-secondary">
                          <th scope="row" className="py-3 text-left font-semibold">
                            <Link href={href({ player: r.opponentId })}>
                              {p?.name ?? "?"}
                              {p && !p.userId && <span className="font-normal text-muted-foreground"> (gość)</span>}
                            </Link>
                          </th>
                          <td className="py-3 text-right text-muted-foreground tabular-nums">{r.shared}</td>
                          <td className="py-3 text-right tabular-nums">
                            <span className={cn(r.mine > r.theirs && "font-bold text-highlight")}>{r.mine}</span>
                            {" : "}
                            <span className={cn(r.theirs > r.mine && "font-bold text-highlight")}>{r.theirs}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="text-xs text-muted-foreground">
                  Kto zajął wyższe miejsce we wspólnych rozgrywkach (bez gier kooperacyjnych).
                </p>
              </section>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
            <section className="flex flex-col gap-2">
              <h2 className="font-heading text-xl font-semibold">Najczęściej grane</h2>
              {top.map((t) => {
                const g = games.get(t.gameId);
                if (!g) return null;
                const title = g.displayName ?? g.name;
                const sub = [
                  `${Math.round((t.wins / t.plays) * 100)}% wygranych`,
                  t.best !== null ? `rekord ${t.best}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Link
                    key={t.gameId}
                    href={`/games/${g.id}`}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 hover:border-muted-foreground/50"
                  >
                    <GameCover
                      title={title}
                      seed={g.id}
                      src={g.thumbnailUrl}
                      sizes="44px"
                      className="size-11 shrink-0 rounded-[10px]"
                      initialsClassName="text-[15px]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{title}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">{sub}</span>
                    </span>
                    <span className="font-heading text-xl font-bold">{t.plays}</span>
                  </Link>
                );
              })}
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="font-heading text-xl font-semibold">Kiedy gracie</h2>
              <div
                role="img"
                aria-label={`Najwięcej rozgrywek: ${WEEKDAYS[busiestDay]}. ${WEEKDAYS.map((d, i) => `${d} ${weekdays[i]}`).join(", ")}`}
                className="flex flex-col gap-1.5"
              >
                <div className="grid h-24 grid-cols-7 items-end gap-2">
                  {weekdays.map((count, i) => (
                    <div
                      key={WEEKDAYS[i]}
                      className={cn("rounded-t-md", i === busiestDay ? "bg-primary" : "bg-accent")}
                      style={{ height: `${Math.max(4, (count / maxDay) * 100)}%` }}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-2 text-center text-xs text-muted-foreground">
                  {WEEKDAYS.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <MoreStats
            period={period}
            nights={nightSummary(plays)}
            records={records}
            fresh={fresh}
            shelf={shelf}
            games={games}
            showShelf={Boolean(subject.userId)}
          />
        </>
      )}
    </>
  );
}

export default function StatsPage({ searchParams }: PageProps<"/stats">) {
  return (
    <div className="flex flex-col gap-5">
      <Suspense fallback={<PageSkeleton />}>
        <StatsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
