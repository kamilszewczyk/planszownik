import { Camera } from "lucide-react";
import Link from "next/link";
import { GameCover } from "@/components/game-cover";
import { formatDuration, formatRelativeDay, plural } from "@/lib/format";
import { type PlayWithDetails, sortParticipants } from "@/lib/plays";
import { cn } from "@/lib/utils";

export function participantLabel(pp: { score: number | null; player: { name: string; userId: string | null } }) {
  const name = pp.player.userId ? pp.player.name : `${pp.player.name} (gość)`;
  return pp.score === null ? name : `${name} ${pp.score}`;
}

/** A play card: game, when and how long, and results as chips (winner first). */
export function PlayListItem({ play, now }: { play: PlayWithDetails; now: Date }) {
  const title = play.game.displayName ?? play.game.name;
  const participants = sortParticipants(play.participants);
  const coopLost = play.scoringType === "cooperative" && !participants.some((p) => p.isWinner);
  const meta = [
    formatRelativeDay(play.playedAt, now),
    play.durationMin ? formatDuration(play.durationMin) : null,
    `${participants.length} ${plural(participants.length, "gracz", "graczy", "graczy")}`,
  ].filter(Boolean);

  return (
    <Link href={`/plays/${play.id}`} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 hover:border-muted-foreground/50">
      <div className="flex items-center gap-3">
        <GameCover
          title={title}
          seed={play.game.id}
          src={play.game.thumbnailUrl}
          sizes="44px"
          className="size-11 shrink-0 rounded-[10px]"
          initialsClassName="text-[15px]"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold">{title}</div>
          <div className="truncate text-[13px] text-muted-foreground">{meta.join(" · ")}</div>
        </div>
        {play.photos.length > 0 && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground" aria-label={`${play.photos.length} zdjęć`}>
            <Camera className="size-4" aria-hidden="true" />
            {play.photos.length}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {play.scoringType === "cooperative" && (
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[13px] font-semibold",
              coopLost ? "bg-destructive/15 text-destructive" : "bg-win-surface text-highlight",
            )}
          >
            {coopLost ? "Porażka" : "★ Wygrana"}
          </span>
        )}
        {participants.map((pp) => (
          <span
            key={pp.id}
            className={cn(
              "rounded-full px-2.5 py-1 text-[13px]",
              pp.isWinner && play.scoringType !== "cooperative"
                ? "bg-win-surface font-semibold text-highlight"
                : "bg-secondary font-medium text-foreground/85",
            )}
          >
            {pp.isWinner && play.scoringType !== "cooperative" && "★ "}
            {participantLabel(pp)}
          </span>
        ))}
      </div>
    </Link>
  );
}
