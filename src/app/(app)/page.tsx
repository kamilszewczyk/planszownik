import { and, countDistinct, eq, gte, sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { PageSkeleton } from "@/components/page-skeleton";
import { NightListItem } from "@/components/night-list-item";
import { PlayListItem } from "@/components/play-list-item";
import { db } from "@/db";
import { play, playParticipant } from "@/db/schema";
import { plural, toDayKey } from "@/lib/format";
import { groupByNight } from "@/lib/night-groups";
import { getPlayerForUser, listPlays } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";

const WARSAW = "Europe/Warsaw";
const dateFormatter = new Intl.DateTimeFormat("pl-PL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: WARSAW,
});
const monthFormatter = new Intl.DateTimeFormat("pl-PL", { month: "long", timeZone: WARSAW });

/** Start of the current month in Warsaw, as an instant. */
function monthStart(now: Date): Date {
  const [y, m] = toDayKey(now).split("-");
  // Midnight Warsaw time is 23:00 or 22:00 UTC the day before; the earlier one is safe for "this month".
  const firstUtc = new Date(`${y}-${m}-01T00:00:00Z`);
  const offsetHours = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: WARSAW, hour: "2-digit", hourCycle: "h23" }).format(firstUtc),
  );
  return new Date(firstUtc.getTime() - offsetHours * 60 * 60 * 1000);
}

async function HomeContent() {
  const user = await requireApprovedUser();
  const me = await getPlayerForUser(user.id);
  const now = new Date();
  const since = monthStart(now);

  const [[month], recent] = await Promise.all([
    db
      .select({
        plays: sql<number>`count(*)::int`,
        wins: sql<number>`count(*) filter (where ${playParticipant.isWinner})::int`,
        games: countDistinct(play.gameId),
      })
      .from(playParticipant)
      .innerJoin(play, eq(play.id, playParticipant.playId))
      .where(and(eq(playParticipant.playerId, me.id), eq(play.status, "finished"), gte(play.playedAt, since))),
    listPlays({ limit: 8 }),
  ]);

  const kpis = [
    { value: month.plays, label: plural(month.plays, "rozgrywka", "rozgrywki", "rozgrywek") },
    { value: month.wins, label: plural(month.wins, "wygrana", "wygrane", "wygranych") },
    { value: month.games, label: plural(month.games, "gra", "różne gry", "różnych gier") },
  ];

  return (
    <>
      <header className="flex items-center justify-between">
        <div>
          <div className="text-sm text-muted-foreground first-letter:uppercase">{dateFormatter.format(now)}</div>
          <h1 className="mt-0.5 font-heading text-[28px] font-bold tracking-tight">Cześć, {user.name.split(" ")[0]}</h1>
        </div>
        <Link href="/profile" aria-label="Profil">
          <Avatar name={user.name} seed={user.id} className="size-11" />
        </Link>
      </header>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-10">
        <section aria-label="Podsumowanie miesiąca" className="rounded-[20px] border border-border bg-card p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-lg font-semibold first-letter:uppercase">{monthFormatter.format(now)}</h2>
            <Link href="/stats" className="text-sm font-semibold text-highlight">
              Statystyki
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-xl bg-secondary px-3 py-2.5">
                <div className="font-heading text-[26px] leading-none font-bold">{k.value}</div>
                <div className="mt-1 text-xs text-muted-foreground">{k.label}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-xl font-semibold">Ostatnie rozgrywki</h2>
            {recent.length > 0 && (
              <Link href="/plays" className="text-sm font-semibold text-highlight">
                Historia
              </Link>
            )}
          </div>
          {recent.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
              <p className="font-semibold">Jeszcze nic nie zagraliście</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Dodaj grę w zakładce Gry, a potem zapisz wynik przyciskiem „+”.
              </p>
            </div>
          ) : (
            groupByNight(recent).map((item) =>
            item.kind === "night" ? (
              <NightListItem key={item.nightId} nightId={item.nightId} plays={item.plays} now={now} />
            ) : (
              <PlayListItem key={item.play.id} play={item.play} now={now} />
            ),
          )
          )}
        </section>
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<PageSkeleton />}>
        <HomeContent />
      </Suspense>
    </div>
  );
}
