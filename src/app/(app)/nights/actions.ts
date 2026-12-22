"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { gameNight, play } from "@/db/schema";
import { dissolveIfTooSmall } from "@/lib/nights";
import { canEditPlay, getPlay, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";

/** Anyone who could edit one of the night's plays may edit the night. */
async function canEditNight(nightId: string, userId: string) {
  const plays = await db.query.play.findMany({
    where: eq(play.nightId, nightId),
    columns: { createdById: true },
    with: { participants: { with: { player: { columns: { userId: true } } } } },
  });
  return plays.some((p) => canEditPlay(p, userId));
}

export async function updateNightAction(
  nightId: string,
  input: { location: string; notes: string },
): Promise<{ error?: string }> {
  const user = await requireApprovedUser();
  if (!UUID_RE.test(nightId)) return { error: "Nie znaleziono wieczoru." };
  const location = input.location.trim();
  const notes = input.notes.trim();
  if (location.length > 80) return { error: "Nazwa miejsca jest za długa." };
  if (notes.length > 2000) return { error: "Notatka jest za długa." };
  if (!(await canEditNight(nightId, user.id))) return { error: "Nie możesz edytować tego wieczoru." };

  await db
    .update(gameNight)
    .set({ location: location || null, notes: notes || null })
    .where(eq(gameNight.id, nightId));
  revalidatePath("/", "layout");
  return {};
}

/** Takes a play out of its night (e.g. a different group played that day). */
export async function detachPlayAction(playId: string) {
  const user = await requireApprovedUser();
  if (!UUID_RE.test(playId)) return;
  const existing = await getPlay(playId);
  if (!existing?.nightId || !canEditPlay(existing, user.id)) return;
  await db.update(play).set({ nightId: null }).where(eq(play.id, playId));
  await dissolveIfTooSmall(db, existing.nightId);
  revalidatePath("/", "layout");
}
