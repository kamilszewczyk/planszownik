"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { game, gameName, type ScoringType } from "@/db/schema";
import { addToCollection, importBggGame, removeFromCollection } from "@/lib/games";
import { requireApprovedUser } from "@/lib/session";

export async function addBggGameAction(input: {
  bggId: number;
  displayName: string | null;
  addToCollection: boolean;
}): Promise<{ gameId: string } | { error: string }> {
  const user = await requireApprovedUser();
  if (!Number.isInteger(input.bggId) || input.bggId <= 0) return { error: "Nieprawidłowe ID gry." };

  let gameId: string | null;
  try {
    gameId = await importBggGame(input.bggId, input.displayName, user.id);
  } catch (error) {
    console.error(error);
    return { error: "BoardGameGeek nie odpowiada. Spróbuj za chwilę." };
  }
  if (!gameId) return { error: "Nie znaleziono tej gry w BoardGameGeek." };

  if (input.addToCollection) await addToCollection(user.id, gameId);
  revalidatePath("/games");
  return { gameId };
}

export async function setInCollectionAction(gameId: string, owned: boolean) {
  const user = await requireApprovedUser();
  if (owned) await addToCollection(user.id, gameId);
  else await removeFromCollection(user.id, gameId);
  revalidatePath("/games");
  revalidatePath(`/games/${gameId}`);
}

export type ManualGameState = { error?: string; values?: Record<string, string> };

const SCORING_TYPES: ScoringType[] = ["points", "win_lose", "cooperative"];

function optionalCount(value: FormDataEntryValue | null, max: number): number | null | "invalid" {
  const text = String(value ?? "").trim();
  if (text === "") return null;
  const n = Number(text);
  return Number.isInteger(n) && n > 0 && n <= max ? n : "invalid";
}

export async function createManualGameAction(_prev: ManualGameState, formData: FormData): Promise<ManualGameState> {
  const user = await requireApprovedUser();
  const values = Object.fromEntries([...formData.entries()].map(([k, v]) => [k, String(v)]));

  const name = String(formData.get("name") ?? "").trim();
  const minPlayers = optionalCount(formData.get("minPlayers"), 99);
  const maxPlayers = optionalCount(formData.get("maxPlayers"), 99);
  const playingTime = optionalCount(formData.get("playingTime"), 24 * 60);
  const scoringType = String(formData.get("scoringType")) as ScoringType;

  if (!name) return { error: "Podaj nazwę gry.", values };
  if (name.length > 120) return { error: "Nazwa jest za długa.", values };
  if (minPlayers === "invalid" || maxPlayers === "invalid") return { error: "Liczba graczy musi być liczbą od 1 do 99.", values };
  if (minPlayers && maxPlayers && minPlayers > maxPlayers)
    return { error: "Minimalna liczba graczy jest większa niż maksymalna.", values };
  if (playingTime === "invalid") return { error: "Czas gry podaj w minutach.", values };
  if (!SCORING_TYPES.includes(scoringType)) return { error: "Wybierz, jak liczy się wynik.", values };

  const gameId = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(game)
      .values({ name, minPlayers, maxPlayers, playingTime, scoringType, createdById: user.id })
      .returning({ id: game.id });
    await tx.insert(gameName).values({ gameId: inserted.id, name });
    return inserted.id;
  });
  if (formData.get("addToCollection") === "on") await addToCollection(user.id, gameId);

  revalidatePath("/games");
  redirect(`/games/${gameId}`);
}
