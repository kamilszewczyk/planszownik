import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { play } from "@/db/schema";
import { toCsv } from "@/lib/export";
import { toDayKey } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";

const SCORING_LABELS = { points: "punkty", win_lose: "wygrana/przegrana", cooperative: "kooperacja" } as const;

/** Download of the group's data: CSV (one row per player in a play) or a full JSON copy. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.status !== "approved") return new Response("Unauthorized", { status: 401 });
  const format = request.nextUrl.searchParams.get("format") === "json" ? "json" : "csv";

  const plays = await db.query.play.findMany({
    where: eq(play.status, "finished"),
    orderBy: (p, { asc }) => [asc(p.playedAt), asc(p.createdAt)],
    with: {
      game: { columns: { id: true, bggId: true, name: true, displayName: true } },
      participants: { with: { player: { columns: { id: true, name: true, userId: true } } } },
      photos: { columns: { id: true } },
      night: { columns: { id: true, location: true } },
    },
  });
  const stamp = toDayKey(new Date());

  if (format === "csv") {
    const header = [
      "data",
      "gra",
      "id_bgg",
      "czas_min",
      "liczenie",
      "gracz",
      "gosc",
      "wynik",
      "miejsce",
      "zwyciezca",
      "wieczor_miejsce",
      "notatka",
      "id_partii",
    ];
    const rows = plays.flatMap((p) =>
      p.participants.map((pp) => [
        toDayKey(p.playedAt),
        p.game.displayName ?? p.game.name,
        p.game.bggId,
        p.durationMin,
        SCORING_LABELS[p.scoringType],
        pp.player.name,
        !pp.player.userId,
        pp.score,
        pp.position,
        pp.isWinner,
        p.night?.location,
        p.notes,
        p.id,
      ]),
    );
    return new Response(toCsv(header, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="planszownik-${stamp}.csv"`,
      },
    });
  }

  const [games, players, nights] = await Promise.all([
    db.query.game.findMany({ with: { names: { columns: { name: true } } } }),
    // No e-mails or account details in the export, only names.
    db.query.player.findMany({ columns: { id: true, name: true, userId: true, createdAt: true } }),
    db.query.gameNight.findMany(),
  ]);
  const backup = {
    exportedAt: new Date().toISOString(),
    games: games.map((g) => ({
      id: g.id,
      bggId: g.bggId,
      name: g.name,
      displayName: g.displayName,
      year: g.year,
      scoringType: g.scoringType,
      names: g.names.map((n) => n.name),
    })),
    players: players.map((p) => ({ id: p.id, name: p.name, guest: !p.userId, createdAt: p.createdAt })),
    nights: nights.map((n) => ({ id: n.id, day: n.day, location: n.location, notes: n.notes })),
    plays: plays.map((p) => ({
      id: p.id,
      gameId: p.game.id,
      playedAt: p.playedAt,
      durationMin: p.durationMin,
      scoringType: p.scoringType,
      notes: p.notes,
      nightId: p.nightId,
      participants: p.participants.map((pp) => ({
        playerId: pp.player.id,
        score: pp.score,
        position: pp.position,
        isWinner: pp.isWinner,
      })),
      photos: p.photos.map((ph) => `/api/photos/${ph.id}`),
    })),
  };
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="planszownik-${stamp}.json"`,
    },
  });
}
