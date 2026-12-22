"use client";

import { normalizeText } from "@/lib/text";

import { Crown, Search, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { MAX_PHOTOS, PhotoPicker } from "@/components/photo-picker";
import { Button } from "@/components/ui/button";
import type { ScoringType } from "@/db/schema";
import { plural } from "@/lib/format";
import { parseScore, winnersByScore } from "@/lib/play-results";
import type { PlayerOption, PlayFormGame } from "@/lib/plays";
import { uploadPlayPhoto } from "@/lib/resize-image";
import { cn } from "@/lib/utils";
import { savePlayAction, type SavePlayInput } from "../actions";
import { DateField } from "./date-field";
import { DurationField, defaultDuration } from "./duration-field";
import { GamePicker, GameThumb } from "./game-picker";

type Row = {
  key: string;
  playerId?: string;
  newGuestName?: string;
  name: string;
  sub: string;
  isGuest: boolean;
  score: string;
  isWinner: boolean;
};

export type PlayFormInitial = {
  playId?: string;
  gameId: string | null;
  date: string;
  durationMin: number | null;
  scoringType: ScoringType | null;
  notes: string;
  participants: { playerId: string; score: number | null; isWinner: boolean }[];
  photoCount: number;
};

const SCORING: { value: ScoringType; label: string }[] = [
  { value: "points", label: "Punkty" },
  { value: "win_lose", label: "Kto wygrał" },
  { value: "cooperative", label: "Kooperacja" },
];

const SUGGESTIONS = 5;

function PlayFormInner({
  games,
  players,
  myPlayerId,
  myUserId,
  today,
  initial,
  finishing = false,
}: {
  games: PlayFormGame[];
  players: PlayerOption[];
  myPlayerId: string;
  myUserId: string;
  today: string;
  initial: PlayFormInitial;
  /** Entering results of a play timed with the stopwatch. */
  finishing?: boolean;
}) {
  const router = useRouter();
  const playersById = new Map(players.map((p) => [p.id, p]));
  const describePlayer = (p: PlayerOption) =>
    p.id === myPlayerId ? "Ty" : p.isGuest ? (p.createdById === myUserId ? "Gość · dodany przez Ciebie" : "Gość") : "Konto";

  const [gameId, setGameId] = useState(initial.gameId);
  const [picking, setPicking] = useState(initial.gameId === null);
  const selectedGame = games.find((g) => g.id === gameId) ?? null;

  const [date, setDate] = useState(initial.date);
  const [duration, setDuration] = useState(initial.durationMin ?? defaultDuration(selectedGame?.playingTime ?? null));
  const [durationTouched, setDurationTouched] = useState(initial.durationMin !== null);
  const [scoringType, setScoringType] = useState<ScoringType>(initial.scoringType ?? selectedGame?.scoringType ?? "points");
  const [notes, setNotes] = useState(initial.notes);
  // Once the user taps a crown, stop picking winners from the scores.
  const [manualWinners, setManualWinners] = useState(Boolean(initial.playId) && !finishing);
  const [rows, setRows] = useState<Row[]>(() =>
    initial.participants.flatMap((pp) => {
      const p = playersById.get(pp.playerId);
      return p
        ? [
            {
              key: p.id,
              playerId: p.id,
              name: p.name,
              sub: describePlayer(p),
              isGuest: p.isGuest,
              score: pp.score === null ? "" : String(pp.score),
              isWinner: pp.isWinner,
            },
          ]
        : [];
    }),
  );
  const [showAll, setShowAll] = useState(false);
  const [playerQuery, setPlayerQuery] = useState("");
  const [guestName, setGuestName] = useState<string | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function pickGame(game: PlayFormGame) {
    setGameId(game.id);
    setPicking(false);
    if (!initial.playId) setScoringType(game.scoringType);
    if (!durationTouched) setDuration(defaultDuration(game.playingTime));
    window.scrollTo({ top: 0 });
  }

  function withAutoWinners(next: Row[]): Row[] {
    if (manualWinners || scoringType !== "points") return next;
    const winners = winnersByScore(next.map((r) => parseScore(r.score)));
    return next.map((r, i) => ({ ...r, isWinner: winners[i] }));
  }

  function addPlayer(p: PlayerOption) {
    setRows((current) =>
      withAutoWinners([
        ...current,
        { key: p.id, playerId: p.id, name: p.name, sub: describePlayer(p), isGuest: p.isGuest, score: "", isWinner: false },
      ]),
    );
    setPlayerQuery("");
  }

  function addGuest() {
    const name = guestName?.trim().replace(/\s+/g, " ");
    if (!name) return;
    const same = (other: string) => other.toLocaleLowerCase("pl") === name.toLocaleLowerCase("pl");
    if (rows.some((r) => same(r.name))) {
      setGuestName(null);
      return;
    }
    // Someone with this name already exists: add that person instead of a duplicate guest.
    const existing = players.find((p) => same(p.name) && p.isGuest) ?? players.find((p) => same(p.name));
    if (existing) {
      addPlayer(existing);
      setGuestName(null);
      return;
    }
    setRows((current) => [
      ...current,
      { key: `new-${crypto.randomUUID()}`, newGuestName: name, name, sub: "Nowy gość", isGuest: true, score: "", isWinner: false },
    ]);
    setGuestName(null);
  }

  function setScore(key: string, score: string) {
    setRows((current) => withAutoWinners(current.map((r) => (r.key === key ? { ...r, score } : r))));
  }

  function toggleWinner(key: string) {
    setManualWinners(true);
    setRows((current) => current.map((r) => (r.key === key ? { ...r, isWinner: !r.isWinner } : r)));
  }

  function removeRow(key: string) {
    setRows((current) => withAutoWinners(current.filter((r) => r.key !== key)));
  }

  const coopWin = rows.length > 0 && rows.every((r) => r.isWinner);
  function setCoopResult(win: boolean) {
    setRows((current) => current.map((r) => ({ ...r, isWinner: win })));
  }

  function changeScoringType(type: ScoringType) {
    setScoringType(type);
    if (type === "cooperative") setRows((current) => current.map((r) => ({ ...r, isWinner: false })));
    if (type === "points" && !manualWinners) {
      setRows((current) => {
        const winners = winnersByScore(current.map((r) => parseScore(r.score)));
        return current.map((r, i) => ({ ...r, isWinner: winners[i] }));
      });
    }
  }

  const added = new Set(rows.flatMap((r) => (r.playerId ? [r.playerId] : [])));
  const available = players.filter((p) => !added.has(p.id));
  const suggestions = available.slice(0, SUGGESTIONS);
  const q = normalizeText(playerQuery);
  const filtered = q ? available.filter((p) => normalizeText(p.name).includes(q)) : available;

  function submit() {
    setError(null);
    if (!gameId) return setError("Wybierz grę.");
    if (rows.length === 0) return setError("Dodaj przynajmniej jednego gracza.");
    const input: SavePlayInput = {
      playId: initial.playId,
      gameId,
      date,
      durationMin: duration,
      scoringType,
      notes,
      participants: rows.map((r) => ({
        playerId: r.playerId,
        newGuestName: r.newGuestName,
        score: scoringType === "points" ? parseScore(r.score) : null,
        isWinner: r.isWinner,
      })),
    };
    startTransition(async () => {
      const result = await savePlayAction(input);
      if ("error" in result) return setError(result.error);
      let failed = 0;
      for (const [i, file] of photos.entries()) {
        setProgress(`Wysyłam zdjęcia ${i + 1}/${photos.length}…`);
        await uploadPlayPhoto(result.playId, file).catch(() => failed++);
      }
      if (failed) alert(`Rozgrywka zapisana, ale ${failed} ${plural(failed, "zdjęcia", "zdjęć", "zdjęć")} nie udało się wysłać. Dodaj je na stronie rozgrywki.`);
      router.push(`/plays/${result.playId}`);
    });
  }

  if (picking) {
    return <GamePicker games={games} onPick={pickGame} onClose={gameId ? () => setPicking(false) : undefined} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <h1 className="font-heading text-[26px] font-bold tracking-tight">
          {finishing ? "Wyniki partii" : initial.playId ? "Edycja rozgrywki" : "Nowa rozgrywka"}
        </h1>
        <button type="button" aria-label="Zamknij" onClick={() => router.back()} className="-mr-2.5 flex size-11 items-center justify-center">
          <X className="size-6" aria-hidden="true" />
        </button>
      </header>

      {selectedGame && (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left"
        >
          <GameThumb game={selectedGame} />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-muted-foreground">Gra</span>
            <span className="block truncate text-[17px] font-semibold">{selectedGame.title}</span>
          </span>
          <span className="text-sm font-semibold text-highlight">Zmień</span>
        </button>
      )}

      <DateField value={date} today={today} onChange={setDate} />
      <DurationField
        value={duration}
        onChange={(minutes) => {
          setDuration(minutes);
          setDurationTouched(true);
        }}
      />

      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-heading text-xl font-semibold">Gracze i wyniki</h2>
          <span className="text-[13px] text-muted-foreground">
            {rows.length} {plural(rows.length, "gracz", "graczy", "graczy")}
          </span>
        </div>

        <div role="radiogroup" aria-label="Jak liczy się wynik" className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1">
          {SCORING.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={scoringType === s.value}
              onClick={() => changeScoringType(s.value)}
              className={cn(
                "h-9 rounded-[10px] text-[13px]",
                scoringType === s.value ? "bg-accent font-semibold" : "font-medium text-muted-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {rows.map((r) => (
          <div
            key={r.key}
            className={cn(
              "flex items-center gap-2.5 rounded-2xl border p-2.5",
              r.isWinner && scoringType !== "cooperative" ? "border-primary bg-win-surface" : "border-border bg-card",
            )}
          >
            <Avatar name={r.name} seed={r.playerId ?? r.key} muted={r.isGuest} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{r.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{r.sub}</span>
            </span>
            {scoringType === "points" && (
              <input
                aria-label={`Wynik: ${r.name}`}
                inputMode="numeric"
                enterKeyHint="next"
                value={r.score}
                onChange={(e) => setScore(r.key, e.target.value)}
                placeholder="–"
                className="h-11 w-[72px] rounded-xl border border-border bg-background text-center font-heading text-lg font-bold tabular-nums outline-none focus:border-primary"
              />
            )}
            {scoringType !== "cooperative" && (
              <button
                type="button"
                aria-label={`Zwycięzca: ${r.name}`}
                aria-pressed={r.isWinner}
                onClick={() => toggleWinner(r.key)}
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl",
                  r.isWinner ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
                )}
              >
                <Crown className="size-5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label={`Usuń gracza ${r.name}`}
              onClick={() => removeRow(r.key)}
              className="-mr-1 flex size-8 shrink-0 items-center justify-center text-muted-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}

        {scoringType === "cooperative" && rows.length > 0 && (
          <div role="radiogroup" aria-label="Wynik zespołu" className="grid grid-cols-2 gap-2">
            {[
              { win: true, label: "Wygraliśmy" },
              { win: false, label: "Przegraliśmy" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={coopWin === o.win}
                onClick={() => setCoopResult(o.win)}
                className={cn(
                  "h-11 rounded-xl border text-[15px] font-semibold",
                  coopWin === o.win
                    ? o.win
                      ? "border-primary bg-win-surface text-highlight"
                      : "border-destructive/60 bg-destructive/10 text-destructive"
                    : "border-border bg-card text-muted-foreground",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}

        {scoringType === "points" && rows.length > 1 && (
          <p className="text-[13px] leading-normal text-muted-foreground">
            Zwycięzcę wybieramy po najwyższym wyniku. Dotknij korony, żeby to zmienić (np. remis albo gra bez punktów).
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold">Dodaj gracza</h2>
          {suggestions.some((p) => p.coPlays > 0) && (
            <span className="text-xs text-muted-foreground">od najczęstszych współgraczy</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => addPlayer(p)}
              className="flex h-10 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-medium"
            >
              + {p.name}
              {p.isGuest && " (gość)"}
              {p.coPlays > 0 && <span className="text-xs text-muted-foreground">{p.coPlays}</span>}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setGuestName("")}
            className="flex h-10 items-center gap-1.5 rounded-full border border-dashed border-muted-foreground/50 px-3.5 text-sm font-semibold text-highlight"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            Nowy gość
          </button>
          {available.length > SUGGESTIONS && (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
              className="flex h-10 items-center rounded-full px-3 text-sm font-semibold text-highlight"
            >
              {showAll ? "Zwiń" : `Wszyscy (${available.length})`}
            </button>
          )}
        </div>

        {guestName !== null && (
          <div className="flex gap-2">
            <label htmlFor="guest-name" className="sr-only">
              Imię gościa
            </label>
            <input
              id="guest-name"
              autoFocus
              maxLength={40}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addGuest();
                }
              }}
              placeholder="Imię gościa"
              className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-base outline-none focus:border-primary"
            />
            <Button type="button" onClick={addGuest} className="h-11 rounded-xl px-4">
              Dodaj
            </Button>
          </div>
        )}

        {showAll && (
          <div className="flex flex-col rounded-2xl border border-border bg-card p-2">
            <label className="flex h-10 items-center gap-2 px-2">
              <Search className="size-4 text-muted-foreground" aria-hidden="true" />
              <span className="sr-only">Szukaj gracza</span>
              <input
                type="search"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                placeholder="Szukaj gracza"
                className="min-w-0 flex-1 bg-transparent text-base outline-none"
              />
            </label>
            {filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addPlayer(p)}
                className="flex min-h-11 items-center gap-2.5 rounded-xl px-2 text-left text-[15px] hover:bg-secondary"
              >
                <Avatar name={p.name} seed={p.id} muted={p.isGuest} className="size-7 text-[11px]" />
                <span className="flex-1">
                  {p.name}
                  {p.isGuest && <span className="text-muted-foreground"> (gość)</span>}
                </span>
                {p.coPlays > 0 && <span className="text-xs text-muted-foreground">{p.coPlays}</span>}
              </button>
            ))}
            {filtered.length === 0 && <p className="px-2 py-2 text-sm text-muted-foreground">Brak graczy.</p>}
          </div>
        )}
      </section>

      <div className="flex flex-col gap-2">
        <label htmlFor="notes" className="text-[13px] text-muted-foreground">
          Notatka (opcjonalnie)
        </label>
        <textarea
          id="notes"
          rows={3}
          maxLength={2000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="rounded-2xl border border-border bg-card px-3.5 py-3 text-base outline-none focus:border-primary"
        />
      </div>

      <PhotoPicker
        files={photos}
        onChange={setPhotos}
        max={MAX_PHOTOS - initial.photoCount}
        label={initial.photoCount > 0 ? "Dodaj zdjęcia (pozostałe zmienisz na stronie rozgrywki)" : "Zdjęcia (opcjonalnie)"}
      />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="button" size="xl" disabled={pending} onClick={submit}>
        {pending ? (progress ?? "Zapisuję…") : initial.playId && !finishing ? "Zapisz zmiany" : "Zapisz rozgrywkę"}
      </Button>
    </div>
  );
}

type PlayFormProps = Parameters<typeof PlayFormInner>[0];

/**
 * Next.js keeps visited pages mounted (React Activity), which would bring back the previous
 * play's data. Start fresh on every new navigation; back/forward still restores a draft.
 */
export function PlayForm(props: PlayFormProps) {
  const { bfcacheId } = useRouter();
  return <PlayFormInner key={`${bfcacheId}:${props.initial.playId ?? ""}:${props.initial.gameId ?? ""}`} {...props} />;
}
