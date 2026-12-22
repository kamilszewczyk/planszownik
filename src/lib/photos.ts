import "server-only";
import { del, put } from "@vercel/blob";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { playPhoto } from "@/db/schema";

export const MAX_PHOTOS_PER_PLAY = 6;
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export type UploadError = "too_many" | "too_big" | "bad_type";

export async function savePlayPhoto(playId: string, file: File, userId: string): Promise<{ id: string } | { error: UploadError }> {
  if (!TYPES.includes(file.type)) return { error: "bad_type" };
  if (file.size > MAX_BYTES) return { error: "too_big" };
  const [{ value }] = await db.select({ value: count() }).from(playPhoto).where(eq(playPhoto.playId, playId));
  if (value >= MAX_PHOTOS_PER_PLAY) return { error: "too_many" };

  const blob = await put(`plays/${playId}/photo.jpg`, file, {
    access: "private",
    addRandomSuffix: true,
    contentType: file.type,
  });
  const [row] = await db
    .insert(playPhoto)
    .values({ playId, url: blob.url, uploadedById: userId })
    .returning({ id: playPhoto.id });
  return { id: row.id };
}

export async function deletePlayPhoto(photo: { id: string; url: string }) {
  await db.delete(playPhoto).where(eq(playPhoto.id, photo.id));
  await del(photo.url).catch((e) => console.error("Blob delete failed", e));
}

/** Remove the files of a play that is being deleted (rows go with the play via cascade). */
export async function deleteBlobs(urls: string[]) {
  if (urls.length > 0) await del(urls).catch((e) => console.error("Blob delete failed", e));
}
