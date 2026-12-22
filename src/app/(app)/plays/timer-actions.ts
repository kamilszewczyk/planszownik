"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { game, play, playParticipant } from "@/db/schema";
import { canEditPlay, getPlay, getPlayerForUser, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";

/** "Zacznij partię": creates a play in progress with the current user at the table. */
export async function startPlayAction(gameId: string) {
  const user = await requireApprovedUser();
  if (!UUID_RE.test(gameId)) return;
  const g = await db.query.game.findFirst({ where: eq(game.id, gameId), columns: { id: true, scoringType: true } });
  if (!g) return;
  const me = await getPlayerForUser(user.id);

  // Don't start the same game twice by accident.
  const running = await db.query.play.findFirst({
    where: and(eq(play.gameId, gameId), eq(play.status, "in_progress"), eq(play.createdById, user.id)),
    columns: { id: true },
  });
  if (running) redirect(`/plays/${running.id}/timer`);

  const now = new Date();
  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(play)
      .values({
        gameId,
        status: "in_progress",
        startedAt: now,
        playedAt: now,
        scoringType: g.scoringType,
        createdById: user.id,
      })
      .returning({ id: play.id });
    await tx.insert(playParticipant).values({ playId: created.id, playerId: me.id });
    return created.id;
  });
  revalidatePath("/", "layout");
  redirect(`/plays/${id}/timer`);
}

async function loadRunning(playId: string) {
  const user = await requireApprovedUser();
  if (!UUID_RE.test(playId)) return null;
  const p = await getPlay(playId);
  if (!p || p.status !== "in_progress" || !canEditPlay(p, user.id)) return null;
  return p;
}

export async function pauseTimerAction(playId: string) {
  const p = await loadRunning(playId);
  if (!p || p.pausedAt) return;
  await db.update(play).set({ pausedAt: new Date() }).where(eq(play.id, playId));
  revalidatePath("/", "layout");
}

export async function resumeTimerAction(playId: string) {
  const p = await loadRunning(playId);
  if (!p || !p.pausedAt) return;
  await db
    .update(play)
    .set({
      pausedAt: null,
      pausedSeconds: sql`${play.pausedSeconds} + floor(extract(epoch from now() - ${play.pausedAt}))::int`,
    })
    .where(eq(play.id, playId));
  revalidatePath("/", "layout");
}

export async function cancelTimerAction(playId: string) {
  const p = await loadRunning(playId);
  if (!p) return;
  await db.delete(play).where(and(eq(play.id, playId), eq(play.status, "in_progress")));
  revalidatePath("/", "layout");
  redirect(`/games/${p.gameId}`);
}

/** Who is at the table while the timer runs (scores come later). */
export async function setTablePlayersAction(playId: string, playerIds: string[]) {
  const p = await loadRunning(playId);
  if (!p) return;
  const ids = [...new Set(playerIds.filter((id) => UUID_RE.test(id)))].slice(0, 30);
  const current = p.participants.map((pp) => pp.playerId);
  const toRemove = current.filter((id) => !ids.includes(id));
  const toAdd = ids.filter((id) => !current.includes(id));
  if (toRemove.length)
    await db
      .delete(playParticipant)
      .where(and(eq(playParticipant.playId, playId), inArray(playParticipant.playerId, toRemove)));
  if (toAdd.length)
    await db
      .insert(playParticipant)
      .values(toAdd.map((playerId) => ({ playId, playerId })))
      .onConflictDoNothing();
  revalidatePath(`/plays/${playId}/timer`);
}
