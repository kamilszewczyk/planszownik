"use server";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { game, play, playParticipant, playPhoto, player, type ScoringType } from "@/db/schema";
import { deleteBlobs, deletePlayPhoto } from "@/lib/photos";
import { toDayKey } from "@/lib/format";
import { positionsByScore } from "@/lib/play-results";
import { dissolveIfTooSmall, syncNightForPlay } from "@/lib/nights";
import { canEditPlay, getPlay, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";

export type ParticipantInput = {
  /** Existing player, or… */
  playerId?: string;
  /** …a guest to create on save. */
  newGuestName?: string;
  score: number | null;
  isWinner: boolean;
};

export type SavePlayInput = {
  playId?: string;
  gameId: string;
  /** Calendar day, YYYY-MM-DD (Europe/Warsaw). */
  date: string;
  durationMin: number | null;
  scoringType: ScoringType;
  notes: string;
  participants: ParticipantInput[];
};

const SCORING_TYPES: ScoringType[] = ["points", "win_lose", "cooperative"];

class DuplicatePlayerError extends Error {}

function validate(input: SavePlayInput): string | null {
  if (!UUID_RE.test(input.gameId)) return "Wybierz grę.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) return "Nieprawidłowa data.";
  if (input.date > toDayKey(new Date())) return "Data nie może być z przyszłości.";
  if (
    input.durationMin !== null &&
    !(Number.isInteger(input.durationMin) && input.durationMin > 0 && input.durationMin <= 24 * 60)
  )
    return "Nieprawidłowy czas gry.";
  if (!SCORING_TYPES.includes(input.scoringType)) return "Nieprawidłowy sposób liczenia wyniku.";
  if (input.notes.length > 2000) return "Notatka jest za długa.";
  if (input.participants.length === 0) return "Dodaj przynajmniej jednego gracza.";
  if (input.participants.length > 30) return "Za dużo graczy.";
  const ids = input.participants.flatMap((p) => (p.playerId ? [p.playerId] : []));
  if (new Set(ids).size !== ids.length) return "Ten sam gracz jest dodany dwa razy.";
  for (const p of input.participants) {
    if (p.playerId && !UUID_RE.test(p.playerId)) return "Nieprawidłowy gracz.";
    if (!p.playerId) {
      const name = p.newGuestName?.trim() ?? "";
      if (name.length === 0 || name.length > 40) return "Podaj imię gościa (do 40 znaków).";
    }
    if (p.score !== null && !(Number.isInteger(p.score) && Math.abs(p.score) < 10_000_000))
      return "Nieprawidłowy wynik.";
  }
  return null;
}

/** Played-at time: now for today's plays, midday for earlier days (keeps the calendar day stable). */
function playedAtFor(date: string): Date {
  return date === toDayKey(new Date()) ? new Date() : new Date(`${date}T12:00:00Z`);
}

export async function savePlayAction(input: SavePlayInput): Promise<{ playId: string } | { error: string }> {
  const user = await requireApprovedUser();
  const error = validate(input);
  if (error) return { error };

  const exists = await db.query.game.findFirst({ where: eq(game.id, input.gameId), columns: { id: true } });
  if (!exists) return { error: "Ta gra nie istnieje." };

  let existing: Awaited<ReturnType<typeof getPlay>> | undefined;
  if (input.playId) {
    if (!UUID_RE.test(input.playId)) return { error: "Nie znaleziono rozgrywki." };
    existing = await getPlay(input.playId);
    if (!existing) return { error: "Nie znaleziono rozgrywki." };
    if (!canEditPlay(existing, user.id)) return { error: "Nie możesz edytować tej rozgrywki." };
  }

  const scores = input.participants.map((p) => (input.scoringType === "points" ? p.score : null));
  const positions = input.scoringType === "points" ? positionsByScore(scores) : scores.map(() => null);
  // In cooperative games everybody wins or loses together.
  const coopWin = input.participants.some((p) => p.isWinner);

  const playedAt = existing && toDayKey(existing.playedAt) === input.date ? existing.playedAt : playedAtFor(input.date);

  let playId: string;
  try {
    playId = await db.transaction(async (tx) => {
      const values = {
        gameId: input.gameId,
        playedAt,
        durationMin: input.durationMin,
        scoringType: input.scoringType,
        notes: input.notes.trim() || null,
        status: "finished" as const,
      };

      let id: string;
      if (existing) {
        id = existing.id;
        await tx.update(play).set(values).where(eq(play.id, id));
        await tx.delete(playParticipant).where(eq(playParticipant.playId, id));
      } else {
        const [inserted] = await tx
          .insert(play)
          .values({ ...values, createdById: user.id })
          .returning({ id: play.id });
        id = inserted.id;
      }

      const playerIds: string[] = [];
      for (const p of input.participants) {
        if (p.playerId) {
          playerIds.push(p.playerId);
        } else {
          // Reuse an existing guest with the same name instead of creating a duplicate.
          const name = p.newGuestName!.trim().replace(/\s+/g, " ");
          const [existingGuest] = await tx
            .select({ id: player.id })
            .from(player)
            .where(and(isNull(player.userId), sql`lower(${player.name}) = lower(${name})`))
            .orderBy(asc(player.createdAt))
            .limit(1);
          if (existingGuest) {
            playerIds.push(existingGuest.id);
          } else {
            const [guest] = await tx.insert(player).values({ name, createdById: user.id }).returning({ id: player.id });
            playerIds.push(guest.id);
          }
        }
      }
      if (new Set(playerIds).size !== playerIds.length) throw new DuplicatePlayerError();

      await tx.insert(playParticipant).values(
        input.participants.map((p, i) => ({
          playId: id,
          playerId: playerIds[i],
          score: scores[i],
          position: positions[i],
          isWinner: input.scoringType === "cooperative" ? coopWin : p.isWinner,
        })),
      );
      // Group into a game night when the play is new (or just finished on the timer) or moved to another day.
      // Other edits keep the night as it is, so a play detached by hand stays detached.
      if (!existing || existing.status !== "finished" || toDayKey(existing.playedAt) !== input.date) {
        await syncNightForPlay(tx, id, user.id);
      }
      return id;
    });
  } catch (e) {
    if (e instanceof DuplicatePlayerError) return { error: "Ten sam gracz jest dodany dwa razy." };
    // E.g. a player that was removed meanwhile (foreign key violation).
    console.error(e);
    return { error: "Nie udało się zapisać rozgrywki. Odśwież stronę i spróbuj ponownie." };
  }

  revalidatePath("/", "layout");
  return { playId };
}

export async function deletePlayAction(playId: string) {
  const user = await requireApprovedUser();
  if (!UUID_RE.test(playId)) return;
  const existing = await getPlay(playId);
  if (!existing || !canEditPlay(existing, user.id)) return;
  await db.delete(play).where(eq(play.id, playId));
  if (existing.nightId) await dissolveIfTooSmall(db, existing.nightId);
  await deleteBlobs(existing.photos.map((p) => p.url));
  revalidatePath("/", "layout");
  redirect("/plays");
}

export async function deletePhotoAction(photoId: string) {
  const user = await requireApprovedUser();
  if (!UUID_RE.test(photoId)) return;
  const photo = await db.query.playPhoto.findFirst({ where: eq(playPhoto.id, photoId) });
  if (!photo) return;
  const existing = await getPlay(photo.playId);
  if (!existing || !canEditPlay(existing, user.id)) return;
  await deletePlayPhoto(photo);
  revalidatePath("/", "layout");
}
