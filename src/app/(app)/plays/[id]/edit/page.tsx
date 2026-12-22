import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { toDayKey } from "@/lib/format";
import { canEditPlay, getPlay, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";
import { loadPlayFormData } from "../../form/load";
import { PlayForm } from "../../form/play-form";

export const metadata: Metadata = { title: "Edycja rozgrywki · Planszownik" };

async function EditPlayContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const user = await requireApprovedUser();
  const [existing, data] = await Promise.all([getPlay(id), loadPlayFormData(user.id)]);
  if (!existing) notFound();
  if (!canEditPlay(existing, user.id)) redirect(`/plays/${id}`);

  return (
    <PlayForm
      {...data}
      myUserId={user.id}
      initial={{
        playId: existing.id,
        gameId: existing.gameId,
        date: toDayKey(existing.playedAt),
        durationMin: existing.durationMin,
        scoringType: existing.scoringType,
        notes: existing.notes ?? "",
        participants: existing.participants.map((pp) => ({
          playerId: pp.playerId,
          score: pp.score,
          isWinner: pp.isWinner,
        })),
      }}
    />
  );
}

export default function EditPlayPage({ params }: PageProps<"/plays/[id]/edit">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditPlayContent params={params} />
    </Suspense>
  );
}
