import { describe, expect, it } from "vitest";
import { formatMinutes, formatPlayers, plural } from "./format";

describe("plural", () => {
  it.each([
    [1, "rozgrywka"],
    [2, "rozgrywki"],
    [4, "rozgrywki"],
    [5, "rozgrywek"],
    [12, "rozgrywek"],
    [14, "rozgrywek"],
    [22, "rozgrywki"],
    [25, "rozgrywek"],
    [0, "rozgrywek"],
  ])("%i", (n, expected) => {
    expect(plural(n, "rozgrywka", "rozgrywki", "rozgrywek")).toBe(expected);
  });
});

describe("formatMinutes", () => {
  it.each([
    [45, "45 min"],
    [60, "1 h"],
    [90, "1 h 30"],
    [125, "2 h 05"],
  ])("%i", (n, expected) => expect(formatMinutes(n)).toBe(expected));
});

describe("formatPlayers", () => {
  it("formats ranges", () => {
    expect(formatPlayers(2, 4)).toBe("2–4 graczy");
    expect(formatPlayers(1, 1)).toBe("1 gracz");
    expect(formatPlayers(4, 4)).toBe("4 graczy");
    expect(formatPlayers(null, null)).toBeNull();
  });
});
