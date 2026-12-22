// Browser-only: shrink a photo before upload (server functions accept at most 4.5 MB per request).

const MAX_SIDE = 1600;
const QUALITY = 0.82;

export async function resizeImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode image"))), "image/jpeg", QUALITY),
  );
}

/** Resize and POST one photo to a play. */
export async function uploadPlayPhoto(playId: string, file: File): Promise<void> {
  const body = new FormData();
  body.append("file", await resizeImage(file), "photo.jpg");
  const res = await fetch(`/api/plays/${playId}/photos`, { method: "POST", body });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Nie udało się wysłać zdjęcia.");
  }
}
