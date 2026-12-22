import { describe, expect, it } from "vitest";
import {
  chartMonths,
  dustyShelf,
  filterByPeriod,
  headToHead,
  hIndex,
  leaderboard,
  longestWinStreak,
  monthlyCounts,
  newGames,
  nightSummary,
  playerRecords,
  recordScore,
  scoreAverages,
  type StatPlay,
  summarize,
  topGames,
  weekdayCounts,
} from "./stats";

const ME = "me";
const ANN = "ann";
const BOB = "bob";

let seq = 0;
function playOf(
  date: string,
  gameId: string,
  seats: [string, number | null, boolean][],
  extra: Partial<StatPlay> = {},
): StatPlay {
  const scores = seats.map(([, s]) => s);
  return {
    id: `p${++seq}`,
    gameId,
    playedAt: new Date(date),
    durationMin: 60,
    scoringType: "points",
    participants: seats.map(([playerId, score, isWinner]) => ({
      playerId,
      score,
      isWinner,
      position: score === null ? null : 1 + scores.filter((s) => s !== null && s > score).length,
    })),
    ...extra,
  };
}

const plays: StatPlay[] = [
  playOf("2026-01-10T18:00:00Z", "brass", [[ME, 150, true], [ANN, 140, false], [BOB, 120, false]]), // Sat
  playOf("2026-01-17T18:00:00Z", "brass", [[ME, 130, false], [ANN, 160, true]]), // Sat
  playOf("2026-02-06T18:00:00Z", "brass", [[ME, 172, true], [BOB, 90, false]]), // Fri
  playOf("2026-03-01T18:00:00Z", "azul", [[ME, 80, true], [ANN, 70, false]]), // Sun
  playOf("2026-03-02T18:00:00Z", "azul", [[ME, 84, true], [ANN, 60, false]]), // Mon
  playOf("2026-12-05T18:00:00Z", "pandemic", [[ME, null, true], [ANN, null, true]], { scoringType: "cooperative" }), // Sat
  playOf("2026-12-06T18:00:00Z", "catan", [[ANN, 10, true], [BOB, 8, false]]), // Sun, without me
];

describe("hIndex", () => {
  it.each([
    [[], 0],
    [[1], 1],
    [[3, 2], 2],
    [[5, 5, 5, 1], 3],
    [[10, 1, 1], 1],
  ])("%j → %i", (counts, expected) => expect(hIndex(counts)).toBe(expected));
});

describe("summarize", () => {
  it("counts the player's plays only", () => {
    expect(summarize(plays, ME)).toEqual({
      plays: 6,
      wins: 5,
      winRate: 5 / 6,
      games: 3,
      hIndex: 2,
      minutes: 360,
      longestWinStreak: 4,
    });
  });
  it("handles no plays", () => {
    expect(summarize([], ME)).toMatchObject({ plays: 0, wins: 0, winRate: null, hIndex: 0 });
  });
});

describe("longestWinStreak", () => {
  it("uses chronological order regardless of input order", () => {
    expect(longestWinStreak([...plays].reverse(), ME)).toBe(4);
    expect(longestWinStreak(plays, BOB)).toBe(0);
  });
});

describe("periods", () => {
  const now = new Date("2026-12-21T20:00:00Z");
  it("filters by Warsaw calendar month and year", () => {
    expect(filterByPeriod(plays, "month", now)).toHaveLength(2);
    expect(filterByPeriod(plays, "year", now)).toHaveLength(7);
    expect(filterByPeriod([{ playedAt: new Date("2025-12-31T23:30:00Z") }], "year", now)).toHaveLength(1); // 00:30 on 1 Jan in Warsaw
  });
  it("lists chart months", () => {
    expect(chartMonths("year", now)[0]).toBe("2026-01");
    expect(chartMonths("all", new Date("2026-03-15T12:00:00Z"))).toEqual([
      "2025-04", "2025-05", "2025-06", "2025-07", "2025-08", "2025-09",
      "2025-10", "2025-11", "2025-12", "2026-01", "2026-02", "2026-03",
    ]);
  });
  it("counts plays and wins per month", () => {
    const months = monthlyCounts(plays, ME, chartMonths("year", now));
    expect(months[0]).toEqual({ month: "2026-01", plays: 2, wins: 1 });
    expect(months[11]).toEqual({ month: "2026-12", plays: 1, wins: 1 });
  });
});

describe("headToHead", () => {
  it("compares finishing order, skipping cooperative games", () => {
    expect(headToHead(plays, ME)).toEqual([
      { opponentId: ANN, shared: 4, mine: 3, theirs: 1 },
      { opponentId: BOB, shared: 2, mine: 2, theirs: 0 },
    ]);
  });
  it("counts a draw for two winners", () => {
    const tie = playOf("2026-05-01T18:00:00Z", "brass", [[ME, 100, true], [ANN, 100, true]]);
    expect(headToHead([tie], ME)).toEqual([{ opponentId: ANN, shared: 1, mine: 0, theirs: 0 }]);
  });
});

describe("topGames", () => {
  it("orders by plays with wins and best score", () => {
    expect(topGames(plays, ME).slice(0, 2)).toEqual([
      { gameId: "brass", plays: 3, wins: 2, best: 172 },
      { gameId: "azul", plays: 2, wins: 2, best: 84 },
    ]);
  });
});

describe("weekdayCounts", () => {
  it("is Monday-first in Warsaw time", () => {
    expect(weekdayCounts(plays)).toEqual([1, 0, 0, 0, 1, 3, 2]);
    expect(weekdayCounts([{ playedAt: new Date("2026-12-20T23:30:00Z") }])).toEqual([1, 0, 0, 0, 0, 0, 0]);
  });
});

describe("game page helpers", () => {
  const brass = plays.filter((p) => p.gameId === "brass");
  it("ranks players by wins", () => {
    expect(leaderboard(brass)).toEqual([
      { playerId: ME, plays: 3, wins: 2 },
      { playerId: ANN, plays: 2, wins: 1 },
      { playerId: BOB, plays: 2, wins: 0 },
    ]);
  });
  it("finds the record score", () => {
    expect(recordScore(brass)).toMatchObject({ playerId: ME, score: 172 });
    expect(recordScore([])).toBeNull();
  });
});

describe("newGames", () => {
  it("lists games first played by the player within the period", () => {
    const march = plays.filter((p) => p.playedAt.toISOString().startsWith("2026-03"));
    expect(newGames(plays, march, ME).map((g) => g.gameId)).toEqual(["azul"]);
  });
  it("ignores games known from before the period", () => {
    const feb = plays.filter((p) => p.playedAt.toISOString().startsWith("2026-02"));
    expect(newGames(plays, feb, ME)).toEqual([]);
  });
});

describe("dustyShelf", () => {
  it("returns never played and long unplayed owned games", () => {
    const now = new Date("2026-10-01T12:00:00Z");
    const result = dustyShelf(["brass", "azul", "catan"], plays, ME, now);
    expect(result.map((g) => g.gameId)).toEqual(["catan", "brass", "azul"]);
    expect(result[0].lastPlayedAt).toBeNull();
  });
  it("skips games played recently", () => {
    const now = new Date("2026-03-10T12:00:00Z");
    expect(dustyShelf(["brass", "azul"], plays, ME, now)).toEqual([]);
  });
});

describe("nightSummary", () => {
  it("counts nights and plays per night", () => {
    const withNights = [
      playOf("2026-05-01T18:00:00Z", "a", [[ME, null, true]], { nightId: "n1" }),
      playOf("2026-05-01T19:00:00Z", "b", [[ME, null, true]], { nightId: "n1" }),
      playOf("2026-05-01T20:00:00Z", "c", [[ME, null, true]], { nightId: "n1" }),
      playOf("2026-05-08T18:00:00Z", "a", [[ME, null, true]], { nightId: "n2" }),
      playOf("2026-05-08T19:00:00Z", "a", [[ME, null, true]], { nightId: "n2" }),
      playOf("2026-05-09T19:00:00Z", "a", [[ME, null, true]]),
    ];
    expect(nightSummary(withNights)).toEqual({ nights: 2, playsPerNight: 2.5 });
    expect(nightSummary([])).toEqual({ nights: 0, playsPerNight: null });
  });
});

describe("playerRecords", () => {
  it("finds the longest play, busiest day and best score", () => {
    const records = playerRecords(
      [
        ...plays,
        playOf("2026-03-02T20:00:00Z", "azul", [[ME, 90, true]], { durationMin: 200 }),
      ],
      ME,
    );
    expect(records.longest).toMatchObject({ gameId: "azul", minutes: 200 });
    expect(records.busiestDay).toEqual({ day: "2026-03-02", plays: 2 });
    expect(records.bestScore).toMatchObject({ gameId: "brass", score: 172 });
  });
});

describe("scoreAverages", () => {
  it("averages winning scores and all scores", () => {
    const sample = [
      playOf("2026-01-01T18:00:00Z", "g", [[ME, 100, true], [ANN, 50, false]]),
      playOf("2026-01-02T18:00:00Z", "g", [[ME, 60, false], [ANN, 80, true]]),
    ];
    expect(scoreAverages(sample)).toEqual({ winner: 90, everyone: 73 });
  });
});
