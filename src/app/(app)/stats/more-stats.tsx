import Link from "next/link";
import { GameCover } from "@/components/game-cover";
import { formatDuration, plural } from "@/lib/format";
import type { NewGame, Period, PlayerRecords, ShelfGame } from "@/lib/stats";

type GameInfo = { id: string; name: string; displayName: string | null; thumbnailUrl: string | null };

const WARSAW = "Europe/Warsaw";
const shortDate = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: WARSAW });
const monthYear = new Intl.DateTimeFormat("pl-PL", { month: "short", year: "numeric", timeZone: WARSAW });
const dayDate = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Game nights, personal records, newly learned games and games gathering dust. */
export function MoreStats({
  period,
  nights,
  records,
  fresh,
  shelf,
  games,
  showShelf,
}: {
  period: Period;
  nights: { nights: number; playsPerNight: number | null };
  records: PlayerRecords;
  fresh: NewGame[];
  shelf: ShelfGame[];
  games: Map<string, GameInfo>;
  showShelf: boolean;
}) {
  const title = (id: string) => {
    const g = games.get(id);
    return g ? (g.displayName ?? g.name) : "?";
  };
  const rows = [
    {
      label: "Wieczory gier",
      value: String(nights.nights),
      note: nights.playsPerNight ? `średnio ${nights.playsPerNight.toFixed(1).replace(".", ",")} partii` : null,
    },
    records.longest && {
      label: "Najdłuższa partia",
      value: formatDuration(records.longest.minutes),
      note: `${title(records.longest.gameId)} · ${shortDate.format(records.longest.playedAt)}`,
    },
    records.busiestDay && {
      label: "Najwięcej partii jednego dnia",
      value: String(records.busiestDay.plays),
      note: dayDate.format(new Date(`${records.busiestDay.day}T12:00:00Z`)),
    },
    records.bestScore && {
      label: "Najwyższy wynik",
      value: String(records.bestScore.score),
      note: `${title(records.bestScore.gameId)} · ${shortDate.format(records.bestScore.playedAt)}`,
    },
  ].filter((r) => r !== null);

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-xl font-semibold">Wieczory i rekordy</h2>
        <dl className="flex flex-col rounded-2xl border border-border bg-card">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0">
              <div className="min-w-0 flex-1">
                <dt className="text-[15px] font-semibold">{r.label}</dt>
                {r.note && <dd className="truncate text-[13px] text-muted-foreground">{r.note}</dd>}
              </div>
              <dd className="font-heading text-xl font-bold">{r.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="flex flex-col gap-5">
        {period !== "all" && (
          <GameList
            title="Nowe gry"
            empty={period === "month" ? "W tym miesiącu bez nowych tytułów." : "W tym roku bez nowych tytułów."}
            items={fresh.map((g) => ({
              id: g.gameId,
              note: `pierwsza partia ${shortDate.format(g.firstPlayedAt)}`,
            }))}
            games={games}
          />
        )}
        {showShelf && (
          <GameList
            title="Kurz na półce"
            empty="Wszystkie gry z kolekcji grane w ostatnich 6 miesiącach."
            hint="Gry z kolekcji nieruszane od pół roku."
            items={shelf.map((g) => ({
              id: g.gameId,
              note: g.lastPlayedAt ? `ostatnio ${monthYear.format(g.lastPlayedAt)}` : "jeszcze nie grana",
            }))}
            games={games}
          />
        )}
      </div>
    </div>
  );
}

function GameList({
  title,
  empty,
  hint,
  items,
  games,
}: {
  title: string;
  empty: string;
  hint?: string;
  items: { id: string; note: string }[];
  games: Map<string, GameInfo>;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        {items.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {items.length} {plural(items.length, "gra", "gry", "gier")}
          </span>
        )}
      </div>
      {hint && items.length > 0 && <p className="-mt-1 text-xs text-muted-foreground">{hint}</p>}
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.slice(0, 6).map((item) => {
            const g = games.get(item.id);
            if (!g) return null;
            const name = g.displayName ?? g.name;
            return (
              <li key={item.id}>
                <Link
                  href={`/games/${g.id}`}
                  className="flex items-center gap-2.5 rounded-2xl border border-border bg-card p-2.5 hover:border-muted-foreground/50"
                >
                  <GameCover
                    title={name}
                    seed={g.id}
                    src={g.thumbnailUrl}
                    sizes="36px"
                    className="size-9 shrink-0 rounded-lg"
                    initialsClassName="text-xs"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.note}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
