import "server-only";
import { and, type SQL, desc, eq, exists, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { col } from "@/db/sql";
import { collectionItem, game, gameName, play } from "@/db/schema";
import { getBggThing } from "./bgg";

export function gameTitle(g: { name: string; displayName: string | null }): string {
  return g.displayName ?? g.name;
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

const playCount = sql<number>`(
  select count(*)::int from ${play} where ${col(play.gameId)} = ${col(game.id)} and ${col(play.status)} = 'finished'
)`;

function inCollection(userId: string) {
  return sql<boolean>`exists (
    select 1 from ${collectionItem}
    where ${col(collectionItem.gameId)} = ${col(game.id)} and ${col(collectionItem.userId)} = ${userId}
  )`;
}

const listColumns = {
  id: game.id,
  bggId: game.bggId,
  name: game.name,
  displayName: game.displayName,
  year: game.year,
  imageUrl: game.imageUrl,
  thumbnailUrl: game.thumbnailUrl,
};

/** All catalog games with play counts and whether the user owns them. */
export async function listGames(userId: string) {
  return db
    .select({ ...listColumns, playCount, inCollection: inCollection(userId) })
    .from(game)
    .orderBy(desc(playCount), sql`lower(coalesce(${game.displayName}, ${game.name}))`);
}

export type GameListItem = Awaited<ReturnType<typeof listGames>>[number];

/** Search the group catalog by any known name (including alternate BGG names). */
export async function searchCatalog(userId: string, query: string, limit = 10) {
  // Accent-insensitive (Postgres unaccent): "skrzydlach" finds "Na skrzydłach".
  const pattern = `%${escapeLike(query)}%`;
  const matches = (column: SQL) => sql`unaccent(lower(${column})) like unaccent(lower(${pattern}))`;
  return db
    .select({ ...listColumns, playCount, inCollection: inCollection(userId) })
    .from(game)
    .where(
      or(
        matches(col(game.name)),
        matches(col(game.displayName)),
        exists(
          db
            .select({ one: sql`1` })
            .from(gameName)
            .where(and(sql`${col(gameName.gameId)} = ${col(game.id)}`, matches(col(gameName.name)))),
        ),
      ),
    )
    .orderBy(desc(playCount))
    .limit(limit);
}

export async function findGamesByBggIds(userId: string, bggIds: number[]) {
  if (bggIds.length === 0) return [];
  return db
    .select({ ...listColumns, playCount, inCollection: inCollection(userId) })
    .from(game)
    .where(inArray(game.bggId, bggIds));
}

/** Adds a BGG game to the shared catalog (or returns the existing one). */
export async function importBggGame(bggId: number, displayName: string | null, userId: string): Promise<string | null> {
  const existing = await db.query.game.findFirst({ where: eq(game.bggId, bggId), columns: { id: true } });
  if (existing) return existing.id;

  const thing = await getBggThing(bggId);
  if (!thing) return null;

  const chosenName = displayName?.trim();
  const [inserted] = await db
    .insert(game)
    .values({
      bggId,
      name: thing.primaryName,
      displayName: chosenName && chosenName !== thing.primaryName ? chosenName : null,
      year: thing.year,
      imageUrl: thing.imageUrl,
      thumbnailUrl: thing.thumbnailUrl,
      minPlayers: thing.minPlayers,
      maxPlayers: thing.maxPlayers,
      playingTime: thing.playingTime,
      weight: thing.weight,
      createdById: userId,
    })
    .onConflictDoNothing({ target: game.bggId })
    .returning({ id: game.id });

  // Lost a race with another insert of the same game.
  if (!inserted) {
    const row = await db.query.game.findFirst({ where: eq(game.bggId, bggId), columns: { id: true } });
    return row?.id ?? null;
  }

  const names = [...new Set([thing.primaryName, ...thing.alternateNames])];
  await db
    .insert(gameName)
    .values(names.map((name) => ({ gameId: inserted.id, name })))
    .onConflictDoNothing();
  return inserted.id;
}

export async function addToCollection(userId: string, gameId: string) {
  await db.insert(collectionItem).values({ userId, gameId }).onConflictDoNothing();
}

export async function removeFromCollection(userId: string, gameId: string) {
  await db.delete(collectionItem).where(and(eq(collectionItem.userId, userId), eq(collectionItem.gameId, gameId)));
}
