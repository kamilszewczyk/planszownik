// Response shape of GET /api/games/search, shared with the client.
import type { GameListItem } from "./games";

export type CatalogGame = Pick<
  GameListItem,
  "id" | "bggId" | "name" | "displayName" | "year" | "thumbnailUrl" | "playCount" | "inCollection"
>;

export type BggResult = {
  bggId: number;
  matchedName: string;
  primaryName: string;
  year: number | null;
  isExpansion: boolean;
  thumbnailUrl: string | null;
};

export type BggPreview = BggResult & {
  imageUrl: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  weight: number | null;
  nameOptions: string[];
};

export type GameSearchResponse =
  | { kind: "empty" }
  | { kind: "name"; catalog: CatalogGame[]; bgg: BggResult[]; bggError: boolean }
  | { kind: "bggId"; bggId: number; catalog: CatalogGame | null; preview: BggPreview | null; bggError: boolean };
