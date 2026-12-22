// Groups existing plays into game nights (same day, shared players). Safe to re-run:
// only plays without a night are touched, existing nights stay as they are.
// Production: node --env-file=.env.local scripts/backfill-nights.ts
import pg from "pg";
import { groupIntoNights } from "../src/lib/night-groups.ts";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const { rows } = await client.query<{ id: string; day: string; night_id: string | null; player_ids: string[]; created_by_id: string | null }>(`
  select p.id, to_char(p.played_at at time zone 'Europe/Warsaw', 'YYYY-MM-DD') as day, p.night_id, p.created_by_id,
         array_agg(pp.player_id::text) as player_ids
  from play p join play_participant pp on pp.play_id = p.id
  where p.status = 'finished'
  group by p.id`);

let created = 0;
let attached = 0;
await client.query("begin");
for (const group of groupIntoNights(rows.map((r) => ({ ...r, playerIds: r.player_ids })))) {
  const loose = group.filter((p) => !p.night_id);
  if (loose.length === 0) continue;
  let nightId = group.find((p) => p.night_id)?.night_id;
  if (!nightId) {
    const result = await client.query<{ id: string }>(
      `insert into game_night (day, created_by_id) values ($1, $2) returning id`,
      [group[0].day, group[0].created_by_id],
    );
    nightId = result.rows[0].id;
    created++;
  }
  await client.query(`update play set night_id = $1 where id = any($2) and night_id is null`, [
    nightId,
    loose.map((p) => p.id),
  ]);
  attached += loose.length;
}
await client.query("commit");
await client.end();
console.log(`Created ${created} nights, attached ${attached} plays.`);
