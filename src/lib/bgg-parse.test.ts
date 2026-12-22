import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  displayNameOptions,
  matchQuality,
  parseGameInput,
  parseSearchXml,
  parseThingXml,
  pickSearchCandidates,
  rankSearchResults,
} from "./bgg-parse";

const fixture = (name: string) => readFileSync(new URL(`./__fixtures__/bgg/${name}`, import.meta.url), "utf8");

describe("parseGameInput", () => {
  it.each([
    ["", { kind: "empty" }],
    ["   ", { kind: "empty" }],
    ["224517", { kind: "bggId", id: 224517 }],
    [" 13 ", { kind: "bggId", id: 13 }],
    ["https://boardgamegeek.com/boardgame/224517/brass-birmingham", { kind: "bggId", id: 224517 }],
    ["boardgamegeek.com/boardgame/167791/terraforming-mars", { kind: "bggId", id: 167791 }],
    ["https://www.boardgamegeek.com/boardgameexpansion/2807/catan-5-6-player", { kind: "bggId", id: 2807 }],
    ["http://boardgamegeek.com/boardgame/13", { kind: "bggId", id: 13 }],
    ["https://boardgamegeek.com/thing/13", { kind: "bggId", id: 13 }],
    ["Na skrzydłach", { kind: "name", query: "Na skrzydłach" }],
    ["7 Cudów Świata", { kind: "name", query: "7 Cudów Świata" }],
    ["https://example.com/boardgame/13", { kind: "name", query: "https://example.com/boardgame/13" }],
  ])("%j", (raw, expected) => {
    expect(parseGameInput(raw)).toEqual(expected);
  });
});

describe("parseSearchXml", () => {
  it("returns the matched (Polish) name for each hit", () => {
    const hits = parseSearchXml(fixture("search-catan-pl.xml"));
    expect(hits[0]).toEqual({ id: 13, name: "Osadnicy z Catanu", year: 1995 });
    expect(hits.length).toBeGreaterThan(5);
  });

  it("handles an empty result", () => {
    expect(parseSearchXml('<?xml version="1.0"?><items total="0"></items>')).toEqual([]);
  });
});

describe("parseThingXml", () => {
  const things = parseThingXml(fixture("thing-brass-catan.xml"));

  it("parses details and stats", () => {
    const brass = things.find((t) => t.id === 224517)!;
    expect(brass).toMatchObject({
      isExpansion: false,
      primaryName: "Brass: Birmingham",
      year: 2018,
      minPlayers: 2,
      maxPlayers: 4,
      playingTime: 120,
      weight: 3.86,
    });
    expect(brass.imageUrl).toMatch(/^https:\/\/cf\.geekdo-images\.com\//);
    expect(brass.thumbnailUrl).toMatch(/^https:\/\/cf\.geekdo-images\.com\//);
    expect(brass.usersRated).toBeGreaterThan(1000);
  });

  it("keeps alternate names, including Polish editions", () => {
    const catan = things.find((t) => t.id === 13)!;
    expect(catan.primaryName).toBe("Catan");
    expect(catan.alternateNames).toContain("Osadnicy z Catanu");
    expect(catan.alternateNames).not.toContain("Catan");
  });
});

describe("ranking", () => {
  it("rates name matches", () => {
    expect(matchQuality("Catan", "catan")).toBe(0);
    expect(matchQuality("Brass: Birmingham", "brass")).toBe(1);
    expect(matchQuality("Iron & Brass", "brass")).toBe(2);
    expect(matchQuality("Na skrzydłach", "na skrzydlach")).toBe(0);
    expect(matchQuality("Catalonia (fan expansion for Brass)", "bras")).toBe(2);
    expect(matchQuality("Embrassed", "brass")).toBe(3);
  });

  it("prefers better matches when picking candidates", () => {
    const hits = [
      { id: 1, name: "City of Brass", year: null },
      { id: 2, name: "Brass: Birmingham", year: 2018 },
      { id: 2, name: "Brass: Birmingham", year: 2018 },
      { id: 3, name: "Brass", year: 2007 },
    ];
    expect(pickSearchCandidates(hits, "brass", 2).map((h) => h.id)).toEqual([3, 2]);
  });

  it("puts exact matches first, then popular games", () => {
    const results = [
      { matchedName: "The Brass Age", usersRated: 35 },
      { matchedName: "Brass: Birmingham", usersRated: 61524 },
      { matchedName: "Brass", usersRated: 10 },
      { matchedName: "Brass: Lancashire", usersRated: 28212 },
    ];
    expect(rankSearchResults(results, "brass").map((r) => r.matchedName)).toEqual([
      "Brass",
      "Brass: Birmingham",
      "Brass: Lancashire",
      "The Brass Age",
    ]);
  });
});

describe("displayNameOptions", () => {
  it("offers the matched name, Polish editions and the primary name", () => {
    const catan = parseThingXml(fixture("thing-brass-catan.xml")).find((t) => t.id === 13)!;
    const options = displayNameOptions(catan, "Osadnicy z Catanu");
    expect(options[0]).toBe("Osadnicy z Catanu");
    expect(options).toContain("Catan");
    expect(new Set(options).size).toBe(options.length);
  });
});
