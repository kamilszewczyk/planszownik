"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GameCover } from "@/components/game-cover";
import { formatClock, useElapsed } from "@/components/use-elapsed";

export type RunningPlay = {
  id: string;
  gameId: string;
  title: string;
  thumbnailUrl: string | null;
  startedAt: string;
  pausedAt: string | null;
  pausedSeconds: number;
};

/** "Trwa partia" bar above the bottom navigation (bottom-right card on desktop). */
export function TimerBar({ play }: { play: RunningPlay }) {
  const pathname = usePathname();
  const elapsed = useElapsed(play.startedAt, play.pausedAt, play.pausedSeconds);
  if (pathname.startsWith(`/plays/${play.id}`)) return null;

  return (
    <Link
      href={`/plays/${play.id}/timer`}
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-40 mx-auto flex max-w-[488px] items-center gap-3 rounded-2xl border border-primary bg-win-surface p-2.5 shadow-lg lg:right-8 lg:bottom-8 lg:left-auto lg:w-[360px]"
    >
      <GameCover
        title={play.title}
        seed={play.gameId}
        src={play.thumbnailUrl}
        sizes="40px"
        className="size-10 shrink-0 rounded-[9px]"
        initialsClassName="text-sm"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-highlight">{play.pausedAt ? "Pauza" : "Trwa partia"}</span>
        <span className="block truncate text-sm font-semibold">{play.title}</span>
      </span>
      <span suppressHydrationWarning className="pr-1.5 font-heading text-lg font-bold tabular-nums">{formatClock(elapsed)}</span>
    </Link>
  );
}
