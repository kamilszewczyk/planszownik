import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { playPhoto } from "@/db/schema";
import { isDevMode } from "@/lib/dev";

export const MAX_PHOTOS_PER_PLAY = 6;
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export type UploadError = "too_many" | "too_big" | "bad_type";

export async function savePlayPhoto(playId: string, file: File, userId: string): Promise<{ id: string } | { error: UploadError }> {
  if (!TYPES.includes(file.type)) return { error: "bad_type" };
  if (file.size > MAX_BYTES) return { error: "too_big" };
  const [{ value }] = await db.select({ value: count() }).from(playPhoto).where(eq(playPhoto.playId, playId));
  if (value >= MAX_PHOTOS_PER_PLAY) return { error: "too_many" };

  const url = isDevMode() ? await saveDevFile(file) : await saveBlob(playId, file);
  const [row] = await db
    .insert(playPhoto)
    .values({ playId, url, uploadedById: userId })
    .returning({ id: playPhoto.id });
  return { id: row.id };
}

export async function deletePlayPhoto(photo: { id: string; url: string }) {
  await db.delete(playPhoto).where(eq(playPhoto.id, photo.id));
  await deleteBlobs([photo.url]);
}

/** Remove the files of a play that is being deleted (rows go with the play via cascade). */
export async function deleteBlobs(urls: string[]) {
  const devFiles = urls.filter((url) => url.startsWith(DEV_PREFIX));
  const blobs = urls.filter((url) => !url.startsWith(DEV_PREFIX));
  await Promise.all(devFiles.map((url) => unlink(devPath(url)).catch(() => {})));
  if (blobs.length > 0) await del(blobs).catch((e) => console.error("Blob delete failed", e));
}

/** Reads a stored photo: a private Vercel Blob, or a local file in dev mode. */
export async function readPhoto(url: string): Promise<{ body: BodyInit; contentType: string; size: number } | null> {
  if (url.startsWith(DEV_PREFIX)) {
    const data = await readFile(devPath(url)).catch(() => null);
    return data && { body: new Uint8Array(data), contentType: "image/jpeg", size: data.byteLength };
  }
  const file = await get(url, { access: "private" });
  if (!file || file.statusCode !== 200) return null;
  return { body: file.stream, contentType: file.blob.contentType, size: file.blob.size };
}

async function saveBlob(playId: string, file: File) {
  const blob = await put(`plays/${playId}/photo.jpg`, file, {
    access: "private",
    addRandomSuffix: true,
    contentType: file.type,
  });
  return blob.url;
}

// Dev mode keeps photos on disk, so the production blob store is never touched.
const DEV_PREFIX = "dev-upload:";
const DEV_DIR = path.join(process.cwd(), ".dev-uploads");
const devPath = (url: string) => path.join(DEV_DIR, path.basename(url.slice(DEV_PREFIX.length)));

async function saveDevFile(file: File) {
  await mkdir(DEV_DIR, { recursive: true });
  const name = `${crypto.randomUUID()}.jpg`;
  await writeFile(path.join(DEV_DIR, name), Buffer.from(await file.arrayBuffer()));
  return DEV_PREFIX + name;
}
