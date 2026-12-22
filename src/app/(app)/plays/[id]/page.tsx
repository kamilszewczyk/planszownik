import { ChevronLeft, MoonStar, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { GameCover } from "@/components/game-cover";
import { NarrowPage } from "@/components/narrow-page";
import { PageSkeleton } from "@/components/page-skeleton";
import { db } from "@/db";
import { formatDuration } from "@/lib/format";
import { canEditPlay, getPlay, sortParticipants, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { DeletePlayButton } from "./delete-play-button";
import { DetachNightButton } from "./detach-night-button";
import { PlayPhotos } from "./play-photos";

export const metadata: Metadata = { title: "Rozgrywka · Planszownik" };

const WARSAW = "Europe/Warsaw";
const dayFormatter = new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", timeZone: WARSAW });
const savedFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: WARSAW,
});

async function PlayContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const user = await requireApprovedUser();
  const p = await getPlay(id);
  if (!p) notFound();

  const creator = p.createdById
    ? await db.query.player.findFirst({ where: (pl, { eq }) => eq(pl.userId, p.createdById!), columns: { name: true } })
    : null;

  const title = p.game.displayName ?? p.game.name;
  const participants = sortParticipants(p.participants);
  const editable = canEditPlay(p, user.id);
  const day = dayFormatter.format(p.playedAt);
  const coop = p.scoringType === "cooperative";
  const coopWin = coop && participants.some((pp) => pp.isWinner);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <Link href="/plays" aria-label="Wróć do historii" className="-ml-2.5 flex size-11 items-center justify-center">
          <ChevronLeft className="size-6" aria-hidden="true" />
        </Link>
        {editable && (
          <Link
            href={`/plays/${p.id}/edit`}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold"
          >
            <Pencil className="size-4" aria-hidden="true" />
            Edytuj
          </Link>
        )}
      </header>

      <Link href={`/games/${p.game.id}`} className="flex items-center gap-3.5">
        <GameCover
          title={title}
          seed={p.game.id}
          src={p.game.imageUrl}
          sizes="64px"
          className="size-16 shrink-0 rounded-2xl"
          initialsClassName="text-xl"
        />
        <span className="min-w-0">
          <span className="block font-heading text-2xl leading-tight font-bold">{title}</span>
          <span className="block text-sm text-muted-foreground first-letter:uppercase">
            {day}
            {p.durationMin ? ` · ${formatDuration(p.durationMin)}` : ""}
          </span>
        </span>
      </Link>

      {p.night && (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-2.5">
          <MoonStar className="size-5 shrink-0 text-highlight" aria-hidden="true" />
          <Link href={`/nights/${p.night.id}`} className="min-w-0 flex-1 truncate text-[15px] font-semibold">
            Część wieczoru gier{p.night.location ? ` · ${p.night.location}` : ""}
          </Link>
          {editable && <DetachNightButton playId={p.id} />}
        </div>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-xl font-semibold">Wyniki</h2>
        {coop && (
          <p
            className={cn(
              "rounded-2xl px-4 py-3 text-[15px] font-semibold",
              coopWin ? "bg-win-surface text-highlight" : "bg-destructive/10 text-destructive",
            )}
          >
            {coopWin ? "★ Wygrana drużyny" : "Porażka drużyny"}
          </p>
        )}
        {participants.map((pp, i) => {
          const highlight = pp.isWinner && !coop;
          const place = p.scoringType === "points" ? pp.position : null;
          return (
            <div
              key={pp.id}
              className={cn(
                "flex items-center gap-3 rounded-2xl border p-3",
                highlight ? "border-primary bg-win-surface" : "border-border bg-card",
              )}
            >
              {!coop && (
                <span
                  className={cn(
                    "w-5 text-center font-heading text-lg font-bold",
                    highlight ? "text-highlight" : "text-muted-foreground",
                  )}
                >
                  {place ?? (pp.isWinner ? "★" : i + 1)}
                </span>
              )}
              <Avatar name={pp.player.name} seed={pp.player.id} muted={!pp.player.userId} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{pp.player.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {[pp.isWinner && !coop ? "Zwycięzca" : null, pp.player.userId ? null : "Gość"].filter(Boolean).join(" · ") ||
                    "Konto"}
                </span>
              </span>
              {pp.score !== null && (
                <span className="font-heading text-xl font-bold tabular-nums">{pp.score}</span>
              )}
            </div>
          );
        })}
      </section>

      <PlayPhotos playId={p.id} photoIds={p.photos.map((ph) => ph.id)} editable={editable} />

      {p.notes && (
        <section className="flex flex-col gap-2">
          <h2 className="font-heading text-xl font-semibold">Notatka</h2>
          <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line">
            {p.notes}
          </p>
        </section>
      )}

      <p className="text-[13px] text-muted-foreground">
        Zapisane {savedFormatter.format(p.createdAt)}
        {creator ? ` przez: ${creator.name}` : ""}. Edytować mogą wszyscy uczestnicy z kontem.
      </p>

      {editable && <DeletePlayButton playId={p.id} />}
    </div>
  );
}

export default function PlayPage({ params }: PageProps<"/plays/[id]">) {
  return (
    <NarrowPage>
      <Suspense fallback={<PageSkeleton />}>
        <PlayContent params={params} />
      </Suspense>
    </NarrowPage>
  );
}
