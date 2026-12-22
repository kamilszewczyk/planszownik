// Pure statistics over a list of finished plays (no database access, unit tested).
import type { ScoringType } from "@/db/schema";
import { toDayKey } from "./format";

export type StatParticipant = {
  playerId: string;
  isWinner: boolean;
  position: number | null;
  score: number | null;
};

export type StatPlay = {
  id: string;
  gameId: string;
  playedAt: Date;
  durationMin: number | null;
  scoringType: ScoringType;
  participants: StatParticipant[];
  nightId?: string | null;
};

export type Period = "month" | "year" | "all";

/** Plays in the current month / year (Europe/Warsaw calendar) or all of them. */
export function filterByPeriod<T extends { playedAt: Date }>(plays: T[], period: Period, now = new Date()): T[] {
  if (period === "all") return plays;
  const key = toDayKey(now).slice(0, period === "month" ? 7 : 4);
  return plays.filter((p) => toDayKey(p.playedAt).startsWith(key));
}

function seat(play: StatPlay, playerId: string) {
  return play.participants.find((p) => p.playerId === playerId);
}

/** Largest h such that h different games were played at least h times each. */
export function hIndex(playCounts: number[]): number {
  const sorted = [...playCounts].sort((a, b) => b - a);
  let h = 0;
  while (h < sorted.length && sorted[h] >= h + 1) h++;
  return h;
}

/** Longest run of consecutive wins, in chronological order. */
export function longestWinStreak(plays: StatPlay[], playerId: string): number {
  const ordered = [...plays].sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  let best = 0;
  let current = 0;
  for (const play of ordered) {
    const me = seat(play, playerId);
    if (!me) continue;
    current = me.isWinner ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

export type Summary = {
  plays: number;
  wins: number;
  /** 0–1, or null without plays. */
  winRate: number | null;
  games: number;
  hIndex: number;
  minutes: number;
  longestWinStreak: number;
};

export function summarize(plays: StatPlay[], playerId: string): Summary {
  const mine = plays.filter((p) => seat(p, playerId));
  const wins = mine.filter((p) => seat(p, playerId)!.isWinner).length;
  const perGame = new Map<string, number>();
  for (const p of mine) perGame.set(p.gameId, (perGame.get(p.gameId) ?? 0) + 1);
  return {
    plays: mine.length,
    wins,
    winRate: mine.length ? wins / mine.length : null,
    games: perGame.size,
    hIndex: hIndex([...perGame.values()]),
    minutes: mine.reduce((sum, p) => sum + (p.durationMin ?? 0), 0),
    longestWinStreak: longestWinStreak(mine, playerId),
  };
}

/** YYYY-MM keys of the 12 months to chart: the given year, or the 12 months up to `now`. */
export function chartMonths(period: Period, now = new Date()): string[] {
  const [y, m] = toDayKey(now).split("-").map(Number);
  if (period === "year") return Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`);
  return Array.from({ length: 12 }, (_, i) => {
    const index = y * 12 + (m - 1) - (11 - i);
    return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  });
}

export function monthlyCounts(plays: StatPlay[], playerId: string, months: string[]) {
  const counts = new Map(months.map((m) => [m, { month: m, plays: 0, wins: 0 }]));
  for (const p of plays) {
    const me = seat(p, playerId);
    const bucket = me && counts.get(toDayKey(p.playedAt).slice(0, 7));
    if (!bucket) continue;
    bucket.plays++;
    if (me.isWinner) bucket.wins++;
  }
  return [...counts.values()];
}

/** -1 when `a` did better than `b`, 1 when worse, 0 when it can't be told apart. */
function compareSeats(a: StatParticipant, b: StatParticipant): number {
  if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
  if (a.position !== null && b.position !== null && a.position !== b.position) return a.position < b.position ? -1 : 1;
  return 0;
}

export type HeadToHead = { opponentId: string; shared: number; mine: number; theirs: number };

/** Record against every co-player in competitive (non-cooperative) plays, most shared plays first. */
export function headToHead(plays: StatPlay[], playerId: string): HeadToHead[] {
  const rows = new Map<string, HeadToHead>();
  for (const p of plays) {
    if (p.scoringType === "cooperative") continue;
    const me = seat(p, playerId);
    if (!me) continue;
    for (const other of p.participants) {
      if (other.playerId === playerId) continue;
      const row = rows.get(other.playerId) ?? { opponentId: other.playerId, shared: 0, mine: 0, theirs: 0 };
      row.shared++;
      const result = compareSeats(me, other);
      if (result < 0) row.mine++;
      if (result > 0) row.theirs++;
      rows.set(other.playerId, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.shared - a.shared || b.mine - b.theirs - (a.mine - a.theirs));
}

export type GameStats = { gameId: string; plays: number; wins: number; best: number | null };

/** The player's most played games with wins and best score. */
export function topGames(plays: StatPlay[], playerId: string): GameStats[] {
  const rows = new Map<string, GameStats>();
  for (const p of plays) {
    const me = seat(p, playerId);
    if (!me) continue;
    const row = rows.get(p.gameId) ?? { gameId: p.gameId, plays: 0, wins: 0, best: null };
    row.plays++;
    if (me.isWinner) row.wins++;
    if (me.score !== null) row.best = row.best === null ? me.score : Math.max(row.best, me.score);
    rows.set(p.gameId, row);
  }
  return [...rows.values()].sort((a, b) => b.plays - a.plays || b.wins - a.wins);
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Warsaw" });
const WEEKDAY_INDEX: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/** Plays per weekday, Monday first (Europe/Warsaw). */
export function weekdayCounts(plays: { playedAt: Date }[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const p of plays) counts[WEEKDAY_INDEX[WEEKDAY.format(p.playedAt)]]++;
  return counts;
}

export type LeaderboardRow = { playerId: string; plays: number; wins: number };

/** Everybody who played the given plays, by wins and then by win rate. */
export function leaderboard(plays: StatPlay[]): LeaderboardRow[] {
  const rows = new Map<string, LeaderboardRow>();
  for (const p of plays) {
    for (const s of p.participants) {
      const row = rows.get(s.playerId) ?? { playerId: s.playerId, plays: 0, wins: 0 };
      row.plays++;
      if (s.isWinner) row.wins++;
      rows.set(s.playerId, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.wins - a.wins || b.wins / b.plays - a.wins / a.plays || b.plays - a.plays);
}

/** Highest score ever entered in the given plays, with who and when. */
export function recordScore(plays: StatPlay[]): { playerId: string; score: number; playedAt: Date } | null {
  let best: { playerId: string; score: number; playedAt: Date } | null = null;
  for (const p of plays) {
    for (const s of p.participants) {
      if (s.score !== null && (!best || s.score > best.score)) best = { playerId: s.playerId, score: s.score, playedAt: p.playedAt };
    }
  }
  return best;
}

export type NewGame = { gameId: string; firstPlayedAt: Date };

/** Games the player played for the first time within `inPeriod` (a subset of `all`), newest first. */
export function newGames(all: StatPlay[], inPeriod: StatPlay[], playerId: string): NewGame[] {
  const first = new Map<string, StatPlay>();
  for (const p of all) {
    if (!seat(p, playerId)) continue;
    const known = first.get(p.gameId);
    if (!known || p.playedAt < known.playedAt) first.set(p.gameId, p);
  }
  const ids = new Set(inPeriod.map((p) => p.id));
  return [...first.values()]
    .filter((p) => ids.has(p.id))
    .map((p) => ({ gameId: p.gameId, firstPlayedAt: p.playedAt }))
    .sort((a, b) => b.firstPlayedAt.getTime() - a.firstPlayedAt.getTime());
}

export type ShelfGame = { gameId: string; lastPlayedAt: Date | null };

/**
 * Owned games the player has never played or not played for `months` months:
 * never-played first, then the longest forgotten.
 */
export function dustyShelf(ownedGameIds: string[], all: StatPlay[], playerId: string, now = new Date(), months = 6) {
  const last = new Map<string, Date>();
  for (const p of all) {
    if (!seat(p, playerId)) continue;
    const known = last.get(p.gameId);
    if (!known || p.playedAt > known) last.set(p.gameId, p.playedAt);
  }
  const limit = new Date(now);
  limit.setMonth(limit.getMonth() - months);
  return ownedGameIds
    .map((gameId): ShelfGame => ({ gameId, lastPlayedAt: last.get(gameId) ?? null }))
    .filter((g) => !g.lastPlayedAt || g.lastPlayedAt < limit)
    .sort((a, b) => (a.lastPlayedAt?.getTime() ?? 0) - (b.lastPlayedAt?.getTime() ?? 0));
}

/** Number of game nights among the plays, and how many of the plays were part of one. */
export function nightSummary(plays: StatPlay[]): { nights: number; playsPerNight: number | null } {
  const counts = new Map<string, number>();
  for (const p of plays) if (p.nightId) counts.set(p.nightId, (counts.get(p.nightId) ?? 0) + 1);
  const inNights = [...counts.values()].reduce((a, b) => a + b, 0);
  return { nights: counts.size, playsPerNight: counts.size ? inNights / counts.size : null };
}

export type PlayerRecords = {
  longest: { gameId: string; minutes: number; playedAt: Date } | null;
  busiestDay: { day: string; plays: number } | null;
  bestScore: { gameId: string; score: number; playedAt: Date } | null;
};

/** The player's personal records: longest play, most plays in one day, highest score. */
export function playerRecords(plays: StatPlay[], playerId: string): PlayerRecords {
  const records: PlayerRecords = { longest: null, busiestDay: null, bestScore: null };
  const perDay = new Map<string, number>();
  for (const p of plays) {
    const me = seat(p, playerId);
    if (!me) continue;
    if (p.durationMin && (!records.longest || p.durationMin > records.longest.minutes)) {
      records.longest = { gameId: p.gameId, minutes: p.durationMin, playedAt: p.playedAt };
    }
    if (me.score !== null && (!records.bestScore || me.score > records.bestScore.score)) {
      records.bestScore = { gameId: p.gameId, score: me.score, playedAt: p.playedAt };
    }
    const day = toDayKey(p.playedAt);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  for (const [day, count] of perDay) {
    if (count >= 2 && (!records.busiestDay || count > records.busiestDay.plays)) records.busiestDay = { day, plays: count };
  }
  return records;
}

/** Average winning score and average score of everyone, in plays scored with points. */
export function scoreAverages(plays: StatPlay[]): { winner: number | null; everyone: number | null } {
  const winners: number[] = [];
  const everyone: number[] = [];
  for (const p of plays) {
    if (p.scoringType !== "points") continue;
    for (const s of p.participants) {
      if (s.score === null) continue;
      everyone.push(s.score);
      if (s.isWinner) winners.push(s.score);
    }
  }
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  return { winner: avg(winners), everyone: avg(everyone) };
}
