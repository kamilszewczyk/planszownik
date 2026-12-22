// Pure helpers for the BoardGameGeek XML API2 (no network, safe to unit test).
import { XMLParser } from "fast-xml-parser";

export type GameInput = { kind: "empty" } | { kind: "bggId"; id: number } | { kind: "name"; query: string };

const BGG_URL = /boardgamegeek\.com\/(?:boardgame|boardgameexpansion|boardgameaccessory|thing)\/(\d+)/i;

/** Tells apart a game name, a bare BGG ID and a BGG link pasted into the "add game" field. */
export function parseGameInput(raw: string): GameInput {
  const value = raw.trim();
  if (value.length === 0) return { kind: "empty" };
  if (/^\d{1,7}$/.test(value)) return { kind: "bggId", id: Number(value) };
  const url = value.match(BGG_URL);
  if (url) return { kind: "bggId", id: Number(url[1]) };
  return { kind: "name", query: value };
}

export type BggSearchHit = {
  id: number;
  /** The name the search matched on (may be an alternate, e.g. a Polish edition title). */
  name: string;
  year: number | null;
};

export type BggThing = {
  id: number;
  isExpansion: boolean;
  primaryName: string;
  alternateNames: string[];
  year: number | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  weight: number | null;
  usersRated: number;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  htmlEntities: true,
  parseAttributeValue: false,
  isArray: (name) => name === "item" || name === "name",
});

type ValueNode = { value?: string } | undefined;
type RawName = { type?: string; value?: string };
type RawItem = {
  id: string;
  type?: string;
  name?: RawName[];
  yearpublished?: ValueNode;
  image?: string;
  thumbnail?: string;
  minplayers?: ValueNode;
  maxplayers?: ValueNode;
  playingtime?: ValueNode;
  statistics?: { ratings?: { averageweight?: ValueNode; usersrated?: ValueNode } };
};

function items(xml: string): RawItem[] {
  const doc = parser.parse(xml) as { items?: { item?: RawItem[] } };
  return doc.items?.item ?? [];
}

/** Positive integer from an attribute, or null (BGG uses 0 for "unknown"). */
function positiveInt(node: ValueNode): number | null {
  const n = Number.parseInt(node?.value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function parseSearchXml(xml: string): BggSearchHit[] {
  return items(xml).flatMap((item) => {
    const name = item.name?.[0]?.value?.trim();
    if (!name) return [];
    return [{ id: Number(item.id), name, year: positiveInt(item.yearpublished) }];
  });
}

export function parseThingXml(xml: string): BggThing[] {
  return items(xml).flatMap((item) => {
    const names = item.name ?? [];
    const primaryName = names.find((n) => n.type === "primary")?.value?.trim();
    if (!primaryName) return [];
    const weight = Number.parseFloat(item.statistics?.ratings?.averageweight?.value ?? "");
    return [
      {
        id: Number(item.id),
        isExpansion: item.type === "boardgameexpansion",
        primaryName,
        alternateNames: names
          .filter((n) => n.type === "alternate" && n.value)
          .map((n) => n.value!.trim())
          .filter((n) => n !== primaryName),
        year: positiveInt(item.yearpublished),
        imageUrl: item.image?.trim() || null,
        thumbnailUrl: item.thumbnail?.trim() || null,
        minPlayers: positiveInt(item.minplayers),
        maxPlayers: positiveInt(item.maxplayers),
        playingTime: positiveInt(item.playingtime),
        weight: Number.isFinite(weight) && weight > 0 ? Math.round(weight * 100) / 100 : null,
        usersRated: positiveInt(item.statistics?.ratings?.usersrated) ?? 0,
      },
    ];
  });
}

function normalize(text: string): string {
  return text
    .toLocaleLowerCase("pl")
    .replace(/ł/g, "l") // "ł" has no Unicode decomposition
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 0 = exact, 1 = starts with the query, 2 = a word starts with it, 3 = anything else. */
export function matchQuality(name: string, query: string): number {
  const n = normalize(name);
  const q = normalize(query);
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  if (n.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(q))) return 2;
  return 3;
}

/**
 * BGG returns search hits alphabetically, so popular games can be buried.
 * Pick the best-matching candidates to look up in detail (limited by `limit`).
 */
export function pickSearchCandidates(hits: BggSearchHit[], query: string, limit: number): BggSearchHit[] {
  const seen = new Set<number>();
  return hits
    .filter((hit) => !seen.has(hit.id) && seen.add(hit.id))
    .map((hit, index) => ({ hit, index, quality: matchQuality(hit.name, query) }))
    .sort((a, b) => a.quality - b.quality || a.index - b.index)
    .slice(0, limit)
    .map(({ hit }) => hit);
}

/** Final order: exact name matches first, then by popularity (number of BGG ratings). */
export function rankSearchResults<T extends { matchedName: string; usersRated: number }>(results: T[], query: string): T[] {
  return [...results].sort((a, b) => {
    const exactA = matchQuality(a.matchedName, query) === 0 ? 0 : 1;
    const exactB = matchQuality(b.matchedName, query) === 0 ? 0 : 1;
    return exactA - exactB || b.usersRated - a.usersRated;
  });
}

const POLISH_LETTERS = /[ąćęłńóśźż]/i;

/** Names to offer as the in-app display name: the matched one, the primary one and Polish-looking editions. */
export function displayNameOptions(thing: BggThing, matchedName?: string): string[] {
  const options = [matchedName, ...thing.alternateNames.filter((n) => POLISH_LETTERS.test(n)), thing.primaryName];
  return [...new Set(options.filter((n): n is string => Boolean(n)))];
}
