"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { playParticipant, player, user } from "@/db/schema";
import { getPlayerForUser, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";

type Result = { ok: true } | { error: string };

function cleanName(name: string): string | null {
  const trimmed = name.trim().replace(/\s+/g, " ");
  return trimmed.length > 0 && trimmed.length <= 40 ? trimmed : null;
}

/** Guests can be managed by whoever added them, and by admins. */
async function loadManagedGuest(guestId: string) {
  const current = await requireApprovedUser();
  if (!UUID_RE.test(guestId)) return null;
  const guest = await db.query.player.findFirst({ where: and(eq(player.id, guestId), isNull(player.userId)) });
  if (!guest) return null;
  if (guest.createdById !== current.id && current.role !== "admin") return null;
  return guest;
}

export async function createGuestAction(name: string): Promise<Result> {
  const current = await requireApprovedUser();
  const clean = cleanName(name);
  if (!clean) return { error: "Podaj imię gościa (do 40 znaków)." };
  await db.insert(player).values({ name: clean, createdById: current.id });
  revalidatePath("/profile");
  return { ok: true };
}

export async function renameGuestAction(guestId: string, name: string): Promise<Result> {
  const guest = await loadManagedGuest(guestId);
  if (!guest) return { error: "Nie możesz zmienić tego gościa." };
  const clean = cleanName(name);
  if (!clean) return { error: "Podaj imię gościa (do 40 znaków)." };
  await db.update(player).set({ name: clean }).where(eq(player.id, guest.id));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteGuestAction(guestId: string): Promise<Result> {
  const guest = await loadManagedGuest(guestId);
  if (!guest) return { error: "Nie możesz usunąć tego gościa." };
  const used = await db.query.playParticipant.findFirst({ where: eq(playParticipant.playerId, guest.id) });
  if (used) return { error: "Ten gość ma rozgrywki. Połącz go z kontem zamiast usuwać." };
  await db.delete(player).where(eq(player.id, guest.id));
  revalidatePath("/profile");
  return { ok: true };
}

/** Moves all of a guest's plays to a registered account and removes the guest. */
export async function mergeGuestAction(guestId: string, userId: string): Promise<Result> {
  const guest = await loadManagedGuest(guestId);
  if (!guest) return { error: "Nie możesz połączyć tego gościa." };
  const target = await db.query.user.findFirst({ where: and(eq(user.id, userId), eq(user.status, "approved")) });
  if (!target) return { error: "Wybierz konto z grupy." };
  const targetPlayer = await getPlayerForUser(target.id);

  await db.transaction(async (tx) => {
    const guestRows = await tx
      .select({ id: playParticipant.id, playId: playParticipant.playId })
      .from(playParticipant)
      .where(eq(playParticipant.playerId, guest.id));
    const playIds = guestRows.map((r) => r.playId);
    const clashes = playIds.length
      ? await tx
          .select({ playId: playParticipant.playId })
          .from(playParticipant)
          .where(and(eq(playParticipant.playerId, targetPlayer.id), inArray(playParticipant.playId, playIds)))
      : [];
    const clashing = new Set(clashes.map((c) => c.playId));

    // If both sat at the same table (shouldn't happen), keep the account's result.
    const drop = guestRows.filter((r) => clashing.has(r.playId)).map((r) => r.id);
    if (drop.length) await tx.delete(playParticipant).where(inArray(playParticipant.id, drop));
    await tx.update(playParticipant).set({ playerId: targetPlayer.id }).where(eq(playParticipant.playerId, guest.id));
    await tx.delete(player).where(eq(player.id, guest.id));
  });

  revalidatePath("/", "layout");
  return { ok: true };
}
