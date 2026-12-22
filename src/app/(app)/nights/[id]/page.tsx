import { ChevronLeft, Crown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { PageSkeleton } from "@/components/page-skeleton";
import { PlayListItem } from "@/components/play-list-item";
import { formatDuration, plural } from "@/lib/format";
import { nightChampions } from "@/lib/night-groups";
import { getNight } from "@/lib/nights";
import { canEditPlay, UUID_RE } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { DetachNightButton } from "../../plays/[id]/detach-night-button";
import { NightEditor } from "./night-editor";

export const metadata: Metadata = { title: "Wieczór gier · Planszownik" };

const dayFormatter = new Intl.DateTimeFormat("pl-PL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

async function NightContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const user = await requireApprovedUser();
  const night = await getNight(id);
  if (!night || night.plays.length === 0) notFound();

  const plays = night.plays;
  const minutes = plays.reduce((sum, p) => sum + (p.durationMin ?? 0), 0);
  const participants = plays.flatMap((p) =>
    p.scoringType === "cooperative" ? [] : p.participants.map((pp) => ({ playerId: pp.player.id, isWinner: pp.isWinner })),
  );
  const people = new Map(plays.flatMap((p) => p.participants.map((pp) => [pp.player.id, pp.player] as const)));
  const wins = new Map<string, number>();
  for (const p of participants) wins.set(p.playerId, (wins.get(p.playerId) ?? 0) + Number(p.isWinner));
  const champions = nightChampions(participants);
  const ranked = [...people.values()].sort(
    (a, b) => (wins.get(b.id) ?? 0) - (wins.get(a.id) ?? 0) || a.name.localeCompare(b.name, "pl"),
  );
  const photoIds = plays.flatMap((p) => p.photos.map((ph) => ph.id));
  const editable = plays.some((p) => canEditPlay({ createdById: p.createdById, participants: p.participants }, user.id));
  const now = new Date();

  const kpis = [
    { value: String(plays.length), label: plural(plays.length, "partia", "partie", "partii") },
    { value: minutes ? formatDuration(minutes) : "–", label: "przy stole" },
    { value: String(people.size), label: plural(people.size, "gracz", "graczy", "graczy") },
  ];

  return (
    <>
      <header className="flex items-start gap-2">
        <Link href="/plays" aria-label="Wróć do historii" className="-ml-2.5 flex size-11 shrink-0 items-center justify-center">
          <ChevronLeft className="size-6" aria-hidden="true" />
        </Link>
        <div className="min-w-0 pt-1">
          <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight">Wieczór gier</h1>
          <p className="mt-0.5 text-sm text-muted-foreground first-letter:uppercase">
            {dayFormatter.format(new Date(`${night.day}T12:00:00Z`))}
            {night.location ? ` · ${night.location}` : ""}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-10">
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-3 gap-2">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-2xl border border-border bg-card px-3 py-3">
                <div className="font-heading text-[22px] leading-none font-bold">{k.value}</div>
                <div className="mt-1.5 text-xs text-muted-foreground">{k.label}</div>
              </div>
            ))}
          </div>

          {champions.length > 0 && (
            <section className="flex items-center gap-3 rounded-2xl border border-primary bg-win-surface p-3.5">
              <Crown className="size-7 shrink-0 text-highlight" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-highlight">
                  {champions.length > 1 ? "Mistrzowie wieczoru" : "Mistrz wieczoru"}
                </div>
                <div className="truncate text-[17px] font-bold">
                  {champions.map((c) => people.get(c.playerId)?.name).join(", ")}
                </div>
                <div className="text-xs text-muted-foreground">
                  {champions[0].wins} {plural(champions[0].wins, "wygrana", "wygrane", "wygranych")}
                </div>
              </div>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h2 className="font-heading text-xl font-semibold">Przy stole</h2>
            <ul className="flex flex-col gap-1.5">
              {ranked.map((p) => {
                const w = wins.get(p.id) ?? 0;
                return (
                  <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5">
                    <Avatar name={p.name} seed={p.id} muted={!p.userId} className="size-9" />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">
                      {p.name}
                      {!p.userId && <span className="font-normal text-muted-foreground"> (gość)</span>}
                    </span>
                    <span className={cn("text-sm", w > 0 ? "font-semibold text-highlight" : "text-muted-foreground")}>
                      {w} {plural(w, "wygrana", "wygrane", "wygranych")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {editable && <NightEditor nightId={night.id} location={night.location ?? ""} notes={night.notes ?? ""} />}
          {!editable && night.notes && (
            <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line">
              {night.notes}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-2.5">
            <h2 className="font-heading text-xl font-semibold">Partie</h2>
            {plays.map((p) => (
              <div key={p.id} className="flex flex-col gap-1">
                <PlayListItem play={p} now={now} />
                {canEditPlay({ createdById: p.createdById, participants: p.participants }, user.id) && (
                  <div className="flex justify-end px-1">
                    <DetachNightButton playId={p.id} />
                  </div>
                )}
              </div>
            ))}
          </section>

          {photoIds.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="font-heading text-xl font-semibold">Zdjęcia</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {photoIds.map((photoId, i) => (
                  <a
                    key={photoId}
                    href={`/api/photos/${photoId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="aspect-[4/3] overflow-hidden rounded-2xl bg-card"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- private photo served by our own route */}
                    <img src={`/api/photos/${photoId}`} alt={`Zdjęcie ${i + 1}`} loading="lazy" className="size-full object-cover" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export default function NightPage({ params }: PageProps<"/nights/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<PageSkeleton />}>
        <NightContent params={params} />
      </Suspense>
    </div>
  );
}
