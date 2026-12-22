"use client";

import { Camera, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { MAX_PHOTOS } from "@/components/photo-picker";
import { uploadPlayPhoto } from "@/lib/resize-image";
import { deletePhotoAction } from "../actions";

export function PlayPhotos({ playId, photoIds, editable }: { playId: string; photoIds: string[]; editable: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [hidden, setHidden] = useState<string[]>([]);
  const visible = photoIds.filter((id) => !hidden.includes(id));

  async function upload(files: File[]) {
    setUploading(true);
    setError(null);
    try {
      for (const file of files.slice(0, MAX_PHOTOS - visible.length)) await uploadPlayPhoto(playId, file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się wysłać zdjęcia.");
    } finally {
      setUploading(false);
      router.refresh();
    }
  }

  if (visible.length === 0 && !editable) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-heading text-xl font-semibold">Zdjęcia</h2>
      <div className="grid grid-cols-2 gap-2">
        {visible.map((id, i) => (
          <div key={id} className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-card">
            <a href={`/api/photos/${id}`} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- private photo served by our own route */}
              <img src={`/api/photos/${id}`} alt={`Zdjęcie ${i + 1}`} loading="lazy" className="size-full object-cover" />
            </a>
            {editable && (
              <button
                type="button"
                aria-label={`Usuń zdjęcie ${i + 1}`}
                onClick={() => {
                  if (!confirm("Usunąć to zdjęcie?")) return;
                  setHidden((h) => [...h, id]);
                  startTransition(() => deletePhotoAction(id));
                }}
                className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full bg-background/80"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>
      {editable && visible.length < MAX_PHOTOS && (
        <button
          type="button"
          disabled={uploading}
          onClick={() => input.current?.click()}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-muted-foreground/50 text-sm font-semibold text-highlight disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <Camera className="size-5" aria-hidden="true" />
          )}
          {uploading ? "Wysyłam…" : "Dodaj zdjęcie"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void upload(files);
        }}
      />
    </section>
  );
}
