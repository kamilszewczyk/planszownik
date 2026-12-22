import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { play, playParticipant } from "@/db/schema";
import type { StatPlay } from "./stats";

/** Finished plays (with all participants) where the player sat, or of one game. */
export async function loadStatPlays(filter: { playerId?: string; gameId?: string }): Promise<StatPlay[]> {
  const conditions = [eq(play.status, "finished")];
  if (filter.gameId) conditions.push(eq(play.gameId, filter.gameId));
  if (filter.playerId) {
    conditions.push(
      inArray(
        play.id,
        db.select({ id: playParticipant.playId }).from(playParticipant).where(eq(playParticipant.playerId, filter.playerId)),
      ),
    );
  }
  const rows = await db.query.play.findMany({
    where: and(...conditions),
    columns: { id: true, gameId: true, playedAt: true, durationMin: true, scoringType: true, nightId: true },
    with: { participants: { columns: { playerId: true, isWinner: true, position: true, score: true } } },
  });
  return rows;
}
