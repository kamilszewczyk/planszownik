import "server-only";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { gameNight, play } from "@/db/schema";
import { toDayKey } from "@/lib/format";
import { groupIntoNights } from "@/lib/night-groups";

type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Puts a (new or re-dated) play into the right game night: the night of other plays that day
 * with the same people, or a new night if there was none yet. Leaves a night it no longer belongs to.
 */
export async function syncNightForPlay(executor: Executor, playId: string, userId: string) {
  const [target] = await executor
    .select({ playedAt: play.playedAt, nightId: play.nightId, nightDay: gameNight.day })
    .from(play)
    .leftJoin(gameNight, eq(gameNight.id, play.nightId))
    .where(eq(play.id, playId));
  if (!target) return;
  const day = toDayKey(target.playedAt);

  let currentNight = target.nightId;
  if (currentNight && target.nightDay !== day) {
    await executor.update(play).set({ nightId: null }).where(eq(play.id, playId));
    await dissolveIfTooSmall(executor, currentNight);
    currentNight = null;
  }

  const sameDay = await executor.execute<{ id: string; night_id: string | null; player_ids: string[] }>(sql`
    select p.id, p.night_id, array_agg(pp.player_id::text) as player_ids
    from play p join play_participant pp on pp.play_id = p.id
    where p.status = 'finished' and (p.played_at at time zone 'Europe/Warsaw')::date = ${day}::date
    group by p.id`);
  const candidates = sameDay.rows.map((r) => ({ id: r.id, day, playerIds: r.player_ids, nightId: r.night_id }));
  const group = groupIntoNights(candidates).find((g) => g.some((p) => p.id === playId));
  if (!group) return;

  let nightId = currentNight ?? group.find((p) => p.nightId)?.nightId ?? null;
  if (!nightId) {
    const [created] = await executor
      .insert(gameNight)
      .values({ day, createdById: userId })
      .returning({ id: gameNight.id });
    nightId = created.id;
  }
  const toAttach = group.filter((p) => !p.nightId).map((p) => p.id);
  for (const id of toAttach) {
    await executor.update(play).set({ nightId }).where(and(eq(play.id, id), isNull(play.nightId)));
  }
}

/** A night needs at least two plays; otherwise it is removed and its last play becomes a plain play. */
export async function dissolveIfTooSmall(executor: Executor, nightId: string) {
  const [{ value }] = await executor.select({ value: count() }).from(play).where(eq(play.nightId, nightId));
  if (value >= 2) return;
  await executor.update(play).set({ nightId: null }).where(eq(play.nightId, nightId));
  await executor.delete(gameNight).where(eq(gameNight.id, nightId));
}

/** A night with its plays (oldest first), participants and photos. */
export async function getNight(id: string) {
  return db.query.gameNight.findFirst({
    where: eq(gameNight.id, id),
    with: {
      plays: {
        where: eq(play.status, "finished"),
        orderBy: (p, { asc }) => [asc(p.playedAt), asc(p.createdAt)],
        with: {
          game: { columns: { id: true, name: true, displayName: true, thumbnailUrl: true, imageUrl: true } },
          participants: { with: { player: { columns: { id: true, name: true, userId: true } } } },
          photos: { columns: { id: true }, orderBy: (ph, { asc }) => [asc(ph.createdAt)] },
          night: { columns: { id: true, day: true, location: true } },
        },
      },
    },
  });
}

export type NightWithPlays = NonNullable<Awaited<ReturnType<typeof getNight>>>;
