// Fills the local dev database with sample data: accounts, guests, games, ~14 months of plays.
// Run through `npm run dev:setup` (which guarantees a local DATABASE_URL). Wipes all data first.
import { readFileSync } from "node:fs";
import pg from "pg";

type SeedGame = {
  bggId: number;
  name: string;
  year: number | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  weight: number | null;
  alternateNames: string[];
};
type Scoring = "points" | "win_lose" | "cooperative";

const url = process.env.DATABASE_URL ?? "";
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
  throw new Error("seed-dev only runs against a local database");
}
const client = new pg.Client({ connectionString: url });
await client.connect();

// Deterministic pseudo-random numbers, so every seed produces the same data shape.
let state = 20261222;
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
const shuffle = <T>(items: T[]) => [...items].sort(() => random() - 0.5);

async function insert(table: string, row: Record<string, unknown>): Promise<string> {
  const columns = Object.keys(row);
  const result = await client.query(
    `insert into "${table}" (${columns.map((c) => `"${c}"`).join(", ")})
     values (${columns.map((_, i) => `$${i + 1}`).join(", ")}) returning *`,
    Object.values(row),
  );
  return result.rows[0].id ?? "";
}

await client.query("begin");
await client.query(
  `truncate "play_photo", "play_participant", "play", "game_night", "collection_item", "game_name", "game", "player",
   "session", "account", "verification", "user" cascade`,
);

// Accounts (emails match DEV_ACCOUNTS in src/lib/dev.ts).
const accounts = [
  { id: "dev-admin", name: "Kamil Dev", email: "admin@dev.local", status: "approved", role: "admin" },
  { id: "dev-ola", name: "Ola Nowak", email: "ola@dev.local", status: "approved", role: "user" },
  { id: "dev-marek", name: "Marek Wiśniewski", email: "marek@dev.local", status: "approved", role: "user" },
  { id: "dev-new", name: "Nowy Gracz", email: "nowy@dev.local", status: "pending", role: "user" },
];
const playerIds: Record<string, string> = {};
for (const a of accounts) {
  await insert("user", { ...a, email_verified: true });
  playerIds[a.id] = await insert("player", { user_id: a.id, name: a.name.split(" ")[0], created_by_id: a.id });
}
for (const name of ["Gosia", "Miłosz", "Bartek"]) {
  playerIds[name] = await insert("player", { name, created_by_id: "dev-admin" });
}

// Games: 20 real BoardGameGeek games (scripts/seed-games.json) and one custom game.
const polishNames: Record<number, string> = {
  13: "Osadnicy z Catanu",
  9209: "Wsiąść do Pociągu",
  266192: "Na skrzydłach",
  68448: "7 Cudów Świata",
  167791: "Terraformacja Marsa",
  178900: "Tajniacy",
  30549: "Pandemia",
  295947: "Kaskadia",
  284083: "Załoga",
};
const scoringByBggId: Record<number, Scoring> = { 30549: "cooperative", 284083: "cooperative", 178900: "win_lose" };
const seedGames: SeedGame[] = JSON.parse(readFileSync(new URL("./seed-games.json", import.meta.url), "utf8"));

const games: { id: string; bggId: number | null; time: number; scoring: Scoring; max: number; min: number }[] = [];
for (const g of seedGames) {
  const scoring = scoringByBggId[g.bggId] ?? "points";
  const id = await insert("game", {
    bgg_id: g.bggId,
    name: g.name,
    display_name: polishNames[g.bggId] ?? null,
    year: g.year,
    image_url: g.imageUrl,
    thumbnail_url: g.thumbnailUrl,
    min_players: g.minPlayers,
    max_players: g.maxPlayers,
    playing_time: g.playingTime,
    weight: g.weight,
    scoring_type: scoring,
    created_by_id: "dev-admin",
  });
  for (const name of new Set([g.name, ...g.alternateNames, ...(polishNames[g.bggId] ? [polishNames[g.bggId]] : [])])) {
    await insert("game_name", { game_id: id, name });
  }
  games.push({
    id,
    bggId: g.bggId,
    time: g.playingTime ?? 45,
    scoring,
    min: Math.max(2, g.minPlayers ?? 2),
    max: Math.min(5, g.maxPlayers ?? 4),
  });
}
const charades = await insert("game", {
  name: "Kalambury",
  min_players: 4,
  max_players: 12,
  playing_time: 30,
  scoring_type: "win_lose",
  created_by_id: "dev-ola",
});
await insert("game_name", { game_id: charades, name: "Kalambury" });
games.push({ id: charades, bggId: null, time: 30, scoring: "win_lose", min: 4, max: 5 });

// Collections. The last owned games of each list are never played (for "dust on the shelf").
const neverPlayed = new Set([games[17].id, games[18].id]);
for (const g of games.slice(0, 14).concat(games[17], games[18])) {
  await insert("collection_item", { user_id: "dev-admin", game_id: g.id, status: "owned" });
}
for (const g of [games[3], games[4], games[9], games[12], games[15], games[20]]) {
  await insert("collection_item", { user_id: "dev-ola", game_id: g.id, status: "owned" });
}
await insert("collection_item", { user_id: "dev-admin", game_id: games[19].id, status: "wishlist" });

// Plays: game nights over the last 14 months, 1-4 plays each, mostly the same crew.
const regulars = [playerIds["dev-admin"], playerIds["dev-ola"], playerIds["dev-marek"]];
const guests = [playerIds.Gosia, playerIds["Miłosz"], playerIds.Bartek];
const playable = games.filter((g) => !neverPlayed.has(g.id));
// Some games are favourites, so the top-games list is not flat.
const weighted = playable.flatMap((g, i) => Array(i < 5 ? 4 : i < 10 ? 2 : 1).fill(g));
const notes = ["Rewanż za zeszły tydzień!", "Nowa strategia na zielonych", "Pierwszy raz z dodatkiem", "Remis o włos"];
const locations = ["u Kamila", "u Oli", "u Marka", null, null];

const now = new Date();
let plays = 0;
for (let daysAgo = 420; daysAgo >= 1; daysAgo -= int(4, 12)) {
  const day = new Date(now.getTime() - daysAgo * 86_400_000);
  const crew = shuffle([...regulars, ...shuffle(guests).slice(0, int(0, 2))]).slice(0, int(2, 5));
  // Regulars always include the admin, so the default stats view has data.
  if (!crew.includes(regulars[0])) crew[0] = regulars[0];
  const location = pick(locations);
  let minutes = 18 * 60 + int(0, 90);
  for (let n = int(1, 4); n > 0; n--) {
    const game = pick(weighted.filter((g) => crew.length >= g.min)) ?? playable[0];
    const seats = crew.slice(0, Math.min(crew.length, game.max));
    const duration = Math.max(10, Math.round((game.time * (0.7 + random() * 0.6)) / 5) * 5);
    const playedAt = new Date(day);
    playedAt.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    minutes += duration + 10;

    const playId = await insert("play", {
      game_id: game.id,
      status: "finished",
      played_at: playedAt,
      duration_min: random() < 0.85 ? duration : null,
      scoring_type: game.scoring,
      location,
      notes: random() < 0.12 ? pick(notes) : null,
      created_by_id: "dev-admin",
      created_at: playedAt,
      updated_at: playedAt,
    });

    const coopWon = random() < 0.55;
    const scores = seats.map(() => (game.scoring === "points" ? int(40, 140) : null));
    const best = game.scoring === "points" ? Math.max(...(scores as number[])) : null;
    const winnerSeat = int(0, seats.length - 1);
    const order = game.scoring === "points" ? [...new Set(scores as number[])].sort((a, b) => b - a) : [];
    for (const [i, playerId] of seats.entries()) {
      const isWinner =
        game.scoring === "cooperative" ? coopWon : game.scoring === "win_lose" ? i === winnerSeat : scores[i] === best;
      await insert("play_participant", {
        play_id: playId,
        player_id: playerId,
        score: scores[i],
        is_winner: isWinner,
        position: game.scoring === "points" ? order.indexOf(scores[i] as number) + 1 : null,
      });
    }
    plays++;
  }
}

await client.query("commit");
await client.end();
console.log(`Seeded ${accounts.length} accounts, ${guests.length} guests, ${games.length} games, ${plays} plays.`);
