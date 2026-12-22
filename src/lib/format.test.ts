import { describe, expect, it } from "vitest";
import { formatDuration, formatMinutes, formatPlayers, formatRelativeDay, plural } from "./format";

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

describe("formatDuration", () => {
  it.each([
    [45, "45 min"],
    [60, "1 godz."],
    [90, "1 godz. 30 min"],
    [165, "2 godz. 45 min"],
  ])("%i", (n, expected) => expect(formatDuration(n)).toBe(expected));
});

describe("formatRelativeDay", () => {
  const now = new Date("2026-12-21T20:00:00Z"); // 21:00 in Warsaw
  it("uses the Warsaw calendar day", () => {
    expect(formatRelativeDay(new Date("2026-12-21T06:00:00Z"), now)).toBe("Dziś");
    expect(formatRelativeDay(new Date("2026-12-20T23:30:00Z"), now)).toBe("Dziś"); // 00:30 local
    expect(formatRelativeDay(new Date("2026-12-20T12:00:00Z"), now)).toBe("Wczoraj");
    expect(formatRelativeDay(new Date("2026-12-17T12:00:00Z"), now)).toBe("17 gru");
    expect(formatRelativeDay(new Date("2026-12-17T12:00:00Z"), now, true)).toBe("17 grudnia");
  });
});
