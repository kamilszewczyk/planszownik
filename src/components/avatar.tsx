import { cn } from "@/lib/utils";

const PALETTE = [
  "bg-[#F0A23B] text-[#1A120A]",
  "bg-[#6CC4B3] text-[#10231F]",
  "bg-[#A3B6E0] text-[#121A2E]",
  "bg-[#E8806A] text-[#2A120C]",
  "bg-[#D9B44A] text-[#1A140A]",
  "bg-[#9BD3C7] text-[#10231F]",
];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function colorFor(seed: string): string {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function Avatar({
  name,
  seed,
  muted = false,
  className,
}: {
  name: string;
  /** Stable value (e.g. user id) that picks the color. */
  seed: string;
  /** Guests are shown in a neutral color. */
  muted?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
        muted ? "bg-accent text-foreground" : colorFor(seed),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
