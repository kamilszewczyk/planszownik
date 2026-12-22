"use client";

import { Camera, X } from "lucide-react";
import { useMemo, useRef } from "react";

export const MAX_PHOTOS = 6;

/** Picks photos locally (camera or gallery) with thumbnails; they are uploaded after the play is saved. */
export function PhotoPicker({
  files,
  onChange,
  max = MAX_PHOTOS,
  label = "Zdjęcia (opcjonalnie)",
}: {
  files: File[];
  onChange: (files: File[]) => void;
  max?: number;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  // At most a few small previews per form, so the object URLs are left for the page to release.
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);

  return (
    <div className="flex flex-col gap-2">
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className="grid grid-cols-3 gap-2">
        {previews.map((src, i) => (
          <div key={src} className="relative aspect-square overflow-hidden rounded-2xl bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
            <img src={src} alt={`Zdjęcie ${i + 1}`} className="size-full object-cover" />
            <button
              type="button"
              aria-label={`Usuń zdjęcie ${i + 1}`}
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full bg-background/80"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-muted-foreground/50 bg-card text-xs font-medium text-highlight"
          >
            <Camera className="size-7" strokeWidth={1.8} aria-hidden="true" />
            Dodaj zdjęcie
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
          onChange([...files, ...picked].slice(0, max));
          e.target.value = "";
        }}
      />
    </div>
  );
}
