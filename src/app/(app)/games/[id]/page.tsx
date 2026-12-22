import { and, avg, count, eq, max, sum } from "drizzle-orm";
import { ChevronLeft, Plus, Timer } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { colorFor, initials } from "@/components/avatar";
import { PageSkeleton } from "@/components/page-skeleton";
import { db } from "@/db";
import { collectionItem, game, play } from "@/db/schema";
import { formatMinutes, formatPlayers } from "@/lib/format";
import { gameTitle } from "@/lib/games";
import { requireApprovedUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { startPlayAction } from "../../plays/timer-actions";
import { CollectionToggle } from "./collection-toggle";

export const metadata: Metadata = { title: "Gra · Planszownik" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFormatter = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" });

async function GameContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const user = await requireApprovedUser();

  const [g, owned, [stats]] = await Promise.all([
    db.query.game.findFirst({ where: eq(game.id, id) }),
    db.query.collectionItem.findFirst({
      where: and(eq(collectionItem.gameId, id), eq(collectionItem.userId, user.id)),
      columns: { gameId: true },
    }),
    db
      .select({
        plays: count(),
        lastPlayedAt: max(play.playedAt),
        avgDuration: avg(play.durationMin),
        totalDuration: sum(play.durationMin),
      })
      .from(play)
      .where(and(eq(play.gameId, id), eq(play.status, "finished"))),
  ]);
  if (!g) notFound();

  const title = gameTitle(g);
  const meta = [
    g.displayName && g.displayName !== g.name ? g.name : null,
    g.year,
    formatPlayers(g.minPlayers, g.maxPlayers),
    g.playingTime ? `${g.playingTime} min` : null,
  ].filter(Boolean);

  const avgDuration = stats.avgDuration ? Number(stats.avgDuration) : null;
  const totalDuration = stats.totalDuration ? Number(stats.totalDuration) : null;

  return (
    <>
      <div className="relative -mx-5 -mt-[calc(env(safe-area-inset-top)+40px)] h-[calc(env(safe-area-inset-top)+230px)] overflow-hidden bg-secondary">
        {g.imageUrl ? (
          <>
            <Image src={g.imageUrl} alt="" fill priority sizes="512px" className="scale-110 object-cover opacity-50 blur-2xl" />
            <Image
              src={g.imageUrl}
              alt=""
              fill
              priority
              sizes="512px"
              className="object-contain px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-4"
            />
          </>
        ) : (
          <div className={cn("flex size-full items-end p-5 font-heading text-[64px] leading-none font-bold", colorFor(g.id))}>
            <span aria-hidden="true" className="opacity-90">
              {initials(title)}
            </span>
          </div>
        )}
        <Link
          href="/games"
          aria-label="Wróć"
          className="absolute top-[calc(env(safe-area-inset-top)+12px)] left-3 flex size-11 items-center justify-center rounded-full bg-background/60 backdrop-blur"
        >
          <ChevronLeft className="size-[22px]" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-5 flex flex-col gap-[22px]">
        <div>
          <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {meta.join(" · ")}
            {g.bggId && (
              <>
                {meta.length > 0 && " · "}
                <a
                  href={`https://boardgamegeek.com/boardgame/${g.bggId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-highlight"
                >
                  BGG #{g.bggId}
                </a>
              </>
            )}
          </p>
          <CollectionToggle gameId={g.id} owned={Boolean(owned)} />
        </div>

        <div className="flex gap-2.5">
          <form action={startPlayAction.bind(null, g.id)} className="flex flex-1">
            <button
              type="submit"
              className="flex h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground"
            >
              <Timer className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
              Zacznij partię
            </button>
          </form>
          <Link
            href={`/plays/new?game=${g.id}`}
            className="flex h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border border-border bg-card text-[15px] font-semibold"
          >
            <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
            Zapisz wynik
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <StatCard
            label="Rozgrywki"
            value={String(stats.plays)}
            note={stats.lastPlayedAt ? `ostatnia ${dateFormatter.format(stats.lastPlayedAt)}` : "jeszcze nie grana"}
          />
          <StatCard
            label="Średni czas"
            value={avgDuration ? formatMinutes(avgDuration) : "–"}
            note={totalDuration ? `łącznie ${formatMinutes(totalDuration)}` : g.playingTime ? `wg BGG ${g.playingTime} min` : ""}
          />
        </div>

        {stats.plays === 0 && (
          <p className="rounded-2xl border border-dashed border-border px-5 py-6 text-center text-sm text-muted-foreground">
            Po pierwszych rozgrywkach zobaczysz tu ranking graczy i swoje wyniki.
          </p>
        )}
      </div>
    </>
  );
}

function StatCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3.5">
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-heading text-[28px] font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{note}</div>
    </div>
  );
}

export default function GamePage({ params }: PageProps<"/games/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GameContent params={params} />
    </Suspense>
  );
}
