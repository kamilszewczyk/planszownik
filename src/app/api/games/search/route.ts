import type { NextRequest } from "next/server";
import { getBggThing, searchBgg } from "@/lib/bgg";
import { displayNameOptions, parseGameInput } from "@/lib/bgg-parse";
import type { BggResult, CatalogGame, GameSearchResponse } from "@/lib/game-search";
import { findGamesByBggIds, searchCatalog } from "@/lib/games";
import { getCurrentUser } from "@/lib/session";

function toCatalogGame({ id, bggId, name, displayName, year, thumbnailUrl, playCount, inCollection }: CatalogGame) {
  return { id, bggId, name, displayName, year, thumbnailUrl, playCount, inCollection };
}

/**
 * GET /api/games/search?q=<name | BGG id | BGG link>[&name=<matched name>]
 * Searches the group catalog first, then BoardGameGeek.
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.status !== "approved") return Response.json({ error: "unauthorized" }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const input = parseGameInput(params.get("q") ?? "");

  if (input.kind === "empty") return Response.json({ kind: "empty" } satisfies GameSearchResponse);

  if (input.kind === "bggId") {
    const [catalogGame] = await findGamesByBggIds(user.id, [input.id]);
    let preview = null;
    let bggError = false;
    try {
      const thing = await getBggThing(input.id);
      if (thing) {
        preview = {
          bggId: thing.id,
          matchedName: params.get("name") ?? thing.primaryName,
          primaryName: thing.primaryName,
          year: thing.year,
          isExpansion: thing.isExpansion,
          thumbnailUrl: thing.thumbnailUrl,
          imageUrl: thing.imageUrl,
          minPlayers: thing.minPlayers,
          maxPlayers: thing.maxPlayers,
          playingTime: thing.playingTime,
          weight: thing.weight,
          nameOptions: displayNameOptions(thing, params.get("name") ?? undefined),
        };
      }
    } catch (error) {
      console.error(error);
      bggError = true;
    }
    return Response.json({
      kind: "bggId",
      bggId: input.id,
      catalog: catalogGame ? toCatalogGame(catalogGame) : null,
      preview,
      bggError,
    } satisfies GameSearchResponse);
  }

  const query = input.query.slice(0, 100);
  if (query.length < 2) return Response.json({ kind: "name", catalog: [], bgg: [], bggError: false } satisfies GameSearchResponse);

  const [catalog, bggOutcome] = await Promise.all([
    searchCatalog(user.id, query),
    searchBgg(query).then(
      (results) => ({ ok: true as const, results }),
      (error: unknown) => {
        console.error(error);
        return { ok: false as const, results: [] };
      },
    ),
  ]);

  // Games already in the catalog are shown in the catalog section only.
  const known = await findGamesByBggIds(
    user.id,
    bggOutcome.results.map((r) => r.id),
  );
  const knownIds = new Set(known.map((g) => g.bggId));
  const catalogIds = new Set(catalog.map((g) => g.id));
  const extraCatalog = known.filter((g) => !catalogIds.has(g.id));

  const bgg: BggResult[] = bggOutcome.results
    .filter((r) => !knownIds.has(r.id))
    .map((r) => ({
      bggId: r.id,
      matchedName: r.matchedName,
      primaryName: r.primaryName,
      year: r.year,
      isExpansion: r.isExpansion,
      thumbnailUrl: r.thumbnailUrl,
    }));

  return Response.json({
    kind: "name",
    catalog: [...catalog, ...extraCatalog].map(toCatalogGame),
    bgg,
    bggError: !bggOutcome.ok,
  } satisfies GameSearchResponse);
}
