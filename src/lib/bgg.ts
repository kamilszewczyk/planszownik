import "server-only";
import { cacheLife } from "next/cache";
import {
  type BggSearchHit,
  type BggThing,
  parseSearchXml,
  parseThingXml,
  pickSearchCandidates,
  rankSearchResults,
} from "./bgg-parse";

const API = "https://boardgamegeek.com/xmlapi2";
/** BGG accepts at most 20 IDs per /thing request. */
const THING_BATCH = 20;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET with the app token; retries when BGG queues the request (202) or rate-limits (429) or hiccups (5xx). */
async function bggGet(path: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      headers: { Authorization: `Bearer ${process.env.BGG_API_TOKEN}` },
      cache: "no-store",
    });
    const retryable = res.status === 202 || res.status === 429 || res.status >= 500;
    if (res.ok && res.status !== 202) return res.text();
    if (!retryable || attempt >= 3) throw new Error(`BGG request failed: ${res.status} ${path}`);
    await sleep(500 * 2 ** attempt);
  }
}

export async function getBggThings(ids: number[]): Promise<BggThing[]> {
  "use cache";
  cacheLife("days");
  const batches: number[][] = [];
  for (let i = 0; i < ids.length; i += THING_BATCH) batches.push(ids.slice(i, i + THING_BATCH));
  const results = await Promise.all(batches.map((batch) => bggGet(`/thing?stats=1&id=${batch.join(",")}`)));
  return results.flatMap(parseThingXml);
}

export async function getBggThing(id: number): Promise<BggThing | null> {
  const [thing] = await getBggThings([id]);
  return thing ?? null;
}

export type BggSearchResult = BggThing & {
  /** Name the search matched on, e.g. "Osadnicy z Catanu" for Catan. */
  matchedName: string;
};

/** Search BGG by name (any language BGG knows), most relevant and popular first. */
export async function searchBgg(query: string, limit = 10): Promise<BggSearchResult[]> {
  "use cache";
  cacheLife("days");
  const hits: BggSearchHit[] = parseSearchXml(
    await bggGet(`/search?type=boardgame,boardgameexpansion&query=${encodeURIComponent(query)}`),
  );
  const candidates = pickSearchCandidates(hits, query, 2 * THING_BATCH);
  const things = new Map((await getBggThings(candidates.map((c) => c.id))).map((t) => [t.id, t]));
  const results = candidates.flatMap((hit) => {
    const thing = things.get(hit.id);
    return thing ? [{ ...thing, matchedName: hit.name }] : [];
  });
  return rankSearchResults(results, query).slice(0, limit);
}
