import "server-only";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { col } from "@/db/sql";
import { collectionItem, game, play, playParticipant, player, user } from "@/db/schema";

export async function getPlayerForUser(userId: string) {
  const row = await db.query.player.findFirst({ where: eq(player.userId, userId) });
  if (row) return row;
  // Safety net for accounts created before the player hook existed.
  const account = await db.query.user.findFirst({ where: eq(user.id, userId), columns: { name: true } });
  const [created] = await db
    .insert(player)
    .values({ userId, name: account?.name.split(" ")[0] || "Gracz", createdById: userId })
    .onConflictDoNothing({ target: player.userId })
    .returning();
  return created ?? (await db.query.player.findFirst({ where: eq(player.userId, userId) }))!;
}

export type PlayerOption = {
  id: string;
  name: string;
  isGuest: boolean;
  createdById: string | null;
  /** Finished plays shared with the current player. */
  coPlays: number;
};

/**
 * Players the group can pick: approved accounts and all guests,
 * most frequent co-players of `myPlayerId` first.
 */
export async function listPlayerOptions(myPlayerId: string): Promise<PlayerOption[]> {
  const mine = db
    .select({ playId: playParticipant.playId })
    .from(playParticipant)
    .innerJoin(play, eq(play.id, playParticipant.playId))
    .where(and(eq(playParticipant.playerId, myPlayerId), eq(play.status, "finished")));

  const rows = await db
    .select({
      id: player.id,
      name: player.name,
      userId: player.userId,
      createdById: player.createdById,
      coPlays: sql<number>`(
        select count(*)::int from ${playParticipant} pp
        where pp.player_id = ${player.id} and pp.play_id in (${mine})
      )`,
    })
    .from(player)
    .leftJoin(user, eq(user.id, player.userId))
    .where(sql`${player.userId} is null or ${user.status} = 'approved'`);

  return rows
    .map((r) => ({
      id: r.id,
      name: r.name,
      isGuest: r.userId === null,
      createdById: r.createdById,
      coPlays: r.coPlays,
    }))
    .sort((a, b) => b.coPlays - a.coPlays || a.name.localeCompare(b.name, "pl"));
}

export type PlayFormGame = {
  id: string;
  title: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  scoringType: "points" | "win_lose" | "cooperative";
  inCollection: boolean;
  lastPlayedAt: Date | null;
};

export async function listPlayFormGames(userId: string): Promise<PlayFormGame[]> {
  const rows = await db
    .select({
      id: game.id,
      name: game.name,
      displayName: game.displayName,
      imageUrl: game.imageUrl,
      thumbnailUrl: game.thumbnailUrl,
      minPlayers: game.minPlayers,
      maxPlayers: game.maxPlayers,
      playingTime: game.playingTime,
      scoringType: game.scoringType,
      inCollection: sql<boolean>`exists (
        select 1 from ${collectionItem} where ${col(collectionItem.gameId)} = ${col(game.id)} and ${col(collectionItem.userId)} = ${userId}
      )`,
      lastPlayedAt: sql<string | null>`(
        select max(${col(play.playedAt)}) from ${play} where ${col(play.gameId)} = ${col(game.id)} and ${col(play.status)} = 'finished'
      )`,
    })
    .from(game);
  return rows
    .map(({ name, displayName, lastPlayedAt, ...rest }) => ({
      ...rest,
      title: displayName ?? name,
      lastPlayedAt: lastPlayedAt ? new Date(lastPlayedAt) : null,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "pl"));
}

export type PlayFilters = { gameId?: string; playerId?: string; year?: number; limit?: number };

function playConditions(filters: PlayFilters) {
  const conditions = [eq(play.status, "finished")];
  if (filters.gameId) conditions.push(eq(play.gameId, filters.gameId));
  if (filters.playerId) {
    conditions.push(
      inArray(
        play.id,
        db
          .select({ id: playParticipant.playId })
          .from(playParticipant)
          .where(eq(playParticipant.playerId, filters.playerId)),
      ),
    );
  }
  if (filters.year) {
    conditions.push(gte(play.playedAt, new Date(`${filters.year}-01-01T00:00:00+01:00`)));
    conditions.push(lt(play.playedAt, new Date(`${filters.year + 1}-01-01T00:00:00+01:00`)));
  }
  return and(...conditions);
}

export async function countPlays(filters: PlayFilters = {}) {
  return db.$count(play, playConditions(filters));
}

/** Finished plays of the whole group, newest first, with game, participants and photo count. */
export async function listPlays(filters: PlayFilters = {}) {
  return db.query.play.findMany({
    where: playConditions(filters),
    orderBy: [desc(play.playedAt), desc(play.createdAt)],
    limit: filters.limit,
    with: {
      game: { columns: { id: true, name: true, displayName: true, thumbnailUrl: true, imageUrl: true } },
      participants: { with: { player: { columns: { id: true, name: true, userId: true } } } },
      photos: { columns: { id: true } },
      night: { columns: { id: true, day: true, location: true } },
    },
  });
}

export type PlayWithDetails = Awaited<ReturnType<typeof listPlays>>[number];
export type ParticipantWithPlayer = PlayWithDetails["participants"][number];

/** Winners first, then by position and score. */
export function sortParticipants<T extends { isWinner: boolean; position: number | null; score: number | null }>(
  participants: T[],
): T[] {
  return [...participants].sort(
    (a, b) =>
      Number(b.isWinner) - Number(a.isWinner) ||
      (a.position ?? 999) - (b.position ?? 999) ||
      (b.score ?? -Infinity) - (a.score ?? -Infinity),
  );
}

export async function getPlay(id: string) {
  return db.query.play.findFirst({
    where: eq(play.id, id),
    with: {
      game: true,
      participants: { with: { player: { columns: { id: true, name: true, userId: true, createdById: true } } } },
      photos: { orderBy: (p, { asc }) => [asc(p.createdAt)] },
      night: { columns: { id: true, day: true, location: true } },
    },
  });
}

/** The creator and every participant with an account may edit or delete a play. */
export function canEditPlay(
  p: { createdById: string | null; participants: { player: { userId: string | null } }[] },
  userId: string,
): boolean {
  return p.createdById === userId || p.participants.some((pp) => pp.player.userId === userId);
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Seconds on the timer: since start, minus pauses (a running pause counts up to `now`). */
export function elapsedSeconds(
  p: { startedAt: Date | null; pausedAt: Date | null; pausedSeconds: number },
  now: Date = new Date(),
): number {
  if (!p.startedAt) return 0;
  const end = p.pausedAt ?? now;
  return Math.max(0, Math.floor((end.getTime() - p.startedAt.getTime()) / 1000) - p.pausedSeconds);
}

/** The most recent timed play in progress that the user started or sits at. */
export async function findRunningPlay(userId: string, playerId: string) {
  const rows = await db
    .select({
      id: play.id,
      startedAt: play.startedAt,
      pausedAt: play.pausedAt,
      pausedSeconds: play.pausedSeconds,
      gameName: game.name,
      gameDisplayName: game.displayName,
      gameId: game.id,
      thumbnailUrl: game.thumbnailUrl,
    })
    .from(play)
    .innerJoin(game, eq(game.id, play.gameId))
    .where(
      and(
        eq(play.status, "in_progress"),
        sql`(${play.createdById} = ${userId} or exists (
          select 1 from ${playParticipant} where ${playParticipant.playId} = ${play.id} and ${playParticipant.playerId} = ${playerId}
        ))`,
      ),
    )
    .orderBy(desc(play.startedAt))
    .limit(1);
  return rows[0] ?? null;
}
