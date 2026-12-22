import { describe, expect, it } from "vitest";
import { parseScore, positionsByScore, winnersByScore } from "./play-results";

describe("positionsByScore", () => {
  it("ranks with ties", () => {
    expect(positionsByScore([151, 168, 122, 151])).toEqual([2, 1, 4, 2]);
  });
  it("skips missing scores", () => {
    expect(positionsByScore([10, null, 20])).toEqual([2, null, 1]);
  });
});

describe("winnersByScore", () => {
  it("picks the top score, ties share the win", () => {
    expect(winnersByScore([151, 168, 122])).toEqual([false, true, false]);
    expect(winnersByScore([90, 90, 10])).toEqual([true, true, false]);
  });
  it("handles negative scores and empty input", () => {
    expect(winnersByScore([-5, -2, null])).toEqual([false, true, false]);
    expect(winnersByScore([null, null])).toEqual([false, false]);
  });
});

describe("parseScore", () => {
  it.each([
    ["168", 168],
    [" 1 024 ", 1024],
    ["-5", -5],
    ["", null],
    ["abc", null],
    ["1.5", null],
  ])("%j", (text, expected) => expect(parseScore(text)).toBe(expected));
});
