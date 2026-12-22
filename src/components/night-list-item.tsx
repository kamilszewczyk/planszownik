import { ChevronRight, MoonStar } from "lucide-react";
import Link from "next/link";
import { GameCover } from "@/components/game-cover";
import { formatDuration, formatRelativeDay, plural } from "@/lib/format";
import { type PlayWithDetails, sortParticipants } from "@/lib/plays";

/** Short result of one play: winners (or the co-op outcome). */
export function playResult(play: PlayWithDetails): string {
  const winners = sortParticipants(play.participants).filter((p) => p.isWinner);
  if (play.scoringType === "cooperative") return winners.length ? "★ Wygrana wspólna" : "Porażka";
  if (winners.length === 0) return "Bez zwycięzcy";
  return "★ " + winners.map((w) => (w.score === null ? w.player.name : `${w.player.name} ${w.score}`)).join(", ");
}

/** Several plays of one evening as a single card; the header opens the night page. */
export function NightListItem({ nightId, plays, now }: { nightId: string; plays: PlayWithDetails[]; now: Date }) {
  const chronological = [...plays].reverse();
  const location = plays[0].night?.location;
  const minutes = plays.reduce((sum, p) => sum + (p.durationMin ?? 0), 0);
  const meta = [
    formatRelativeDay(plays[0].playedAt, now),
    location,
    `${plays.length} ${plural(plays.length, "partia", "partie", "partii")}`,
    minutes ? formatDuration(minutes) : null,
  ].filter(Boolean);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <Link href={`/nights/${nightId}`} className="flex items-center gap-3 border-b border-border p-3.5 hover:bg-accent/40">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-win-surface text-highlight">
          <MoonStar className="size-[22px]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold">Wieczór gier</span>
          <span className="block truncate text-[13px] text-muted-foreground">{meta.join(" · ")}</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
      </Link>
      <ul className="flex flex-col">
        {chronological.map((p) => {
          const title = p.game.displayName ?? p.game.name;
          return (
            <li key={p.id}>
              <Link href={`/plays/${p.id}`} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-accent/40">
                <GameCover
                  title={title}
                  seed={p.game.id}
                  src={p.game.thumbnailUrl}
                  sizes="32px"
                  className="size-8 shrink-0 rounded-lg"
                  initialsClassName="text-xs"
                />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{title}</span>
                <span className="max-w-[55%] truncate text-[13px] font-semibold text-highlight">{playResult(p)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
