import type { Metadata } from "next";
import { Suspense } from "react";
import { NarrowPage } from "@/components/narrow-page";
import { PageSkeleton } from "@/components/page-skeleton";
import { UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";
import { loadPlayFormData } from "../form/load";
import { PlayForm } from "../form/play-form";

export const metadata: Metadata = { title: "Nowa rozgrywka · Planszownik" };

async function NewPlayContent({ searchParams }: { searchParams: Promise<{ game?: string | string[] }> }) {
  const user = await requireApprovedUser();
  const { game } = await searchParams;
  const data = await loadPlayFormData(user.id);
  const gameId = typeof game === "string" && UUID_RE.test(game) && data.games.some((g) => g.id === game) ? game : null;

  return (
    <PlayForm
      {...data}
      myUserId={user.id}
      initial={{
        gameId,
        date: data.today,
        durationMin: null,
        scoringType: null,
        notes: "",
        participants: [{ playerId: data.myPlayerId, score: null, isWinner: false }],
        photoCount: 0,
      }}
    />
  );
}

export default function NewPlayPage({ searchParams }: PageProps<"/plays/new">) {
  return (
    <NarrowPage>
      <Suspense fallback={<PageSkeleton />}>
        <NewPlayContent searchParams={searchParams} />
      </Suspense>
    </NarrowPage>
  );
}
