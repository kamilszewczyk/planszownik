import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { NarrowPage } from "@/components/narrow-page";
import { PageSkeleton } from "@/components/page-skeleton";
import { canEditPlay, getPlay, getPlayerForUser, listPlayerOptions, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";
import { TimerView } from "./timer-view";

export const metadata: Metadata = { title: "Trwa partia · Planszownik" };

async function TimerContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const user = await requireApprovedUser();
  const p = await getPlay(id);
  if (!p) notFound();
  if (p.status !== "in_progress") redirect(`/plays/${id}`);
  if (!canEditPlay(p, user.id)) redirect("/");

  const me = await getPlayerForUser(user.id);
  const players = await listPlayerOptions(me.id);

  return (
    <TimerView
      playId={p.id}
      game={{
        id: p.game.id,
        title: p.game.displayName ?? p.game.name,
        thumbnailUrl: p.game.thumbnailUrl,
        playingTime: p.game.playingTime,
      }}
      startedAt={p.startedAt!.toISOString()}
      pausedAt={p.pausedAt?.toISOString() ?? null}
      pausedSeconds={p.pausedSeconds}
      atTable={p.participants.map((pp) => pp.playerId)}
      players={players}
    />
  );
}

export default function TimerPage({ params }: PageProps<"/plays/[id]/timer">) {
  return (
    <NarrowPage>
      <Suspense fallback={<PageSkeleton />}>
        <TimerContent params={params} />
      </Suspense>
    </NarrowPage>
  );
}
