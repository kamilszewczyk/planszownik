import { describe, expect, it } from "vitest";
import { groupByNight, groupIntoNights, nightChampions } from "./night-groups";

const p = (id: string, day: string, playerIds: string[]) => ({ id, day, playerIds });
const ids = (groups: { id: string }[][]) => groups.map((g) => g.map((x) => x.id).sort()).sort();

describe("groupIntoNights", () => {
  it("groups plays of the same day with a shared player", () => {
    expect(ids(groupIntoNights([p("a", "2026-12-20", ["x", "y"]), p("b", "2026-12-20", ["y", "z"])]))).toEqual([
      ["a", "b"],
    ]);
  });
  it("links plays through a third play", () => {
    const plays = [p("a", "d", ["x"]), p("b", "d", ["y"]), p("c", "d", ["x", "y"])];
    expect(ids(groupIntoNights(plays))).toEqual([["a", "b", "c"]]);
  });
  it("keeps different days and different groups apart", () => {
    const plays = [p("a", "d1", ["x"]), p("b", "d2", ["x"]), p("c", "d1", ["q"]), p("e", "d1", ["q"])];
    expect(ids(groupIntoNights(plays))).toEqual([["c", "e"]]);
  });
  it("ignores single plays", () => {
    expect(groupIntoNights([p("a", "d", ["x"])])).toEqual([]);
  });
});

describe("groupByNight", () => {
  it("collapses a night into one item at its newest play", () => {
    const items = groupByNight([
      { id: "1", nightId: "n" },
      { id: "2", nightId: null },
      { id: "3", nightId: "n" },
    ]);
    expect(items.map((i) => (i.kind === "night" ? `night:${i.plays.map((x) => x.id)}` : i.play.id))).toEqual([
      "night:1,3",
      "2",
    ]);
  });
  it("shows a night with one visible play as a plain play", () => {
    expect(groupByNight([{ id: "1", nightId: "n" }])).toEqual([{ kind: "play", play: { id: "1", nightId: "n" } }]);
  });
});

describe("nightChampions", () => {
  it("returns the players with the most wins, ties included", () => {
    const result = nightChampions([
      { playerId: "a", isWinner: true },
      { playerId: "b", isWinner: true },
      { playerId: "a", isWinner: false },
      { playerId: "c", isWinner: false },
    ]);
    expect(result).toEqual([
      { playerId: "a", wins: 1 },
      { playerId: "b", wins: 1 },
    ]);
  });
  it("is empty when nobody won", () => {
    expect(nightChampions([{ playerId: "a", isWinner: false }])).toEqual([]);
  });
});
