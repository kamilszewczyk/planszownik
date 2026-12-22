"use client";

import { Check, ChevronLeft, Link2, Loader2, PenLine, Plus, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { colorFor, initials } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { parseGameInput } from "@/lib/bgg-parse";
import { plural } from "@/lib/format";
import type { BggPreview, BggResult, CatalogGame, GameSearchResponse } from "@/lib/game-search";
import { cn } from "@/lib/utils";
import { addBggGameAction, setInCollectionAction } from "../actions";

const sectionLabel = "text-[13px] font-semibold tracking-[0.06em] text-muted-foreground uppercase";
const DEBOUNCE_MS = 400;

type Selected = { bggId: number; name: string };
type FetchState = { key: string; data: GameSearchResponse | null; failed: boolean };

/** Fetches /api/games/search for `key` (a query string), debounced, ignoring stale responses. */
function useGameSearch(key: string | null, delay: number) {
  const [state, setState] = useState<FetchState | null>(null);

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/games/search?${key}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        setState({ key, data: (await res.json()) as GameSearchResponse, failed: false });
      } catch {
        if (!controller.signal.aborted) setState({ key, data: null, failed: true });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, delay]);

  const current = state && state.key === key ? state : null;
  return { data: current?.data ?? null, failed: current?.failed ?? false, loading: key !== null && !current };
}

function AddGameFlowInner() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Selected | null>(null);

  const input = parseGameInput(query);
  const searchKey =
    input.kind === "empty" || (input.kind === "name" && input.query.length < 2)
      ? null
      : new URLSearchParams({ q: query.trim() }).toString();
  const previewKey = selected
    ? new URLSearchParams({ q: String(selected.bggId), name: selected.name }).toString()
    : null;

  const search = useGameSearch(selected ? null : searchKey, DEBOUNCE_MS);
  const preview = useGameSearch(previewKey, 0);

  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="game-query" className="text-[13px] text-muted-foreground">
          Nazwa gry, ID lub link z BoardGameGeek
        </label>
        <div className="flex h-[52px] items-center gap-2.5 rounded-2xl border-2 border-border bg-card px-3.5 focus-within:border-primary">
          {input.kind === "bggId" ? (
            <Link2 className="size-[18px] text-muted-foreground" aria-hidden="true" />
          ) : (
            <Search className="size-[18px] text-muted-foreground" aria-hidden="true" />
          )}
          <input
            id="game-query"
            type="search"
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
            }}
            placeholder="np. Na skrzydłach"
            className="min-w-0 flex-1 bg-transparent text-base font-medium text-ellipsis outline-none placeholder:font-normal placeholder:text-muted-foreground"
          />
          {(search.loading || preview.loading) && (
            <Loader2 className="size-[18px] animate-spin text-muted-foreground" aria-label="Szukam" />
          )}
        </div>
        {input.kind === "bggId" && (
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-chart-2">
            <Check className="size-4" strokeWidth={2.6} aria-hidden="true" />
            Rozpoznano {/^\d+$/.test(query.trim()) ? "ID" : "link"} BGG · ID {input.id}
          </p>
        )}
      </div>

      {selected ? (
        <>
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="-my-1 flex min-h-11 items-center gap-1 self-start text-sm font-semibold text-highlight"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Wróć do wyników
          </button>
          <ResultView data={preview.data} failed={preview.failed} onSelect={setSelected} />
        </>
      ) : (
        searchKey && <ResultView data={search.data} failed={search.failed} onSelect={setSelected} />
      )}

      <Link
        href="/games/add/manual"
        className="mt-auto flex items-center gap-3 rounded-2xl border border-dashed border-muted-foreground/50 p-4"
      >
        <PenLine className="size-[22px] text-highlight" strokeWidth={1.8} aria-hidden="true" />
        <span className="flex-1">
          <span className="block text-[15px] font-semibold">Nie ma w BGG? Dodaj ręcznie</span>
          <span className="mt-0.5 block text-[13px] text-muted-foreground">
            Prototyp, gra domowa albo coś bardzo niszowego
          </span>
        </span>
      </Link>
    </>
  );
}

function ResultView({
  data,
  failed,
  onSelect,
}: {
  data: GameSearchResponse | null;
  failed: boolean;
  onSelect: (selected: Selected) => void;
}) {
  if (failed) return <Notice>Coś poszło nie tak. Spróbuj ponownie.</Notice>;
  if (!data || data.kind === "empty") return null;

  if (data.kind === "bggId") {
    if (data.catalog) {
      return (
        <section className="flex flex-col gap-2">
          <h2 className={sectionLabel}>Ta gra jest już w katalogu grupy</h2>
          <CatalogRow game={data.catalog} />
        </section>
      );
    }
    if (data.preview) return <PreviewCard preview={data.preview} />;
    return (
      <Notice>
        {data.bggError
          ? "BoardGameGeek nie odpowiada. Spróbuj za chwilę."
          : `Nie ma gry o ID ${data.bggId} w BoardGameGeek. Sprawdź link.`}
      </Notice>
    );
  }

  const nothing = data.catalog.length === 0 && data.bgg.length === 0;
  return (
    <>
      {data.catalog.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className={sectionLabel}>W katalogu grupy</h2>
          {data.catalog.map((g) => (
            <CatalogRow key={g.id} game={g} />
          ))}
        </section>
      )}
      {data.bgg.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className={sectionLabel}>Z BoardGameGeek</h2>
          {data.bgg.map((r) => (
            <BggRow key={r.bggId} result={r} onSelect={onSelect} />
          ))}
        </section>
      )}
      {data.bggError && <Notice>BoardGameGeek nie odpowiada. Pokazuję tylko gry z katalogu grupy.</Notice>}
      {nothing && !data.bggError && (
        <Notice>
          Nic nie znaleziono. Spróbuj angielskiej nazwy albo wklej link do gry z BoardGameGeek.
        </Notice>
      )}
    </>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-card px-4 py-3 text-sm text-muted-foreground">{children}</p>;
}

function Thumb({ src, title, seed }: { src: string | null; title: string; seed: string }) {
  return (
    <div
      className={cn(
        "relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[10px] font-heading font-bold",
        src ? "bg-secondary" : colorFor(seed),
      )}
    >
      {src ? <Image src={src} alt="" fill sizes="48px" className="object-cover" unoptimized /> : initials(title)}
    </div>
  );
}

function CatalogRow({ game }: { game: CatalogGame }) {
  const [owned, setOwned] = useState(game.inCollection);
  const [pending, startTransition] = useTransition();
  const title = game.displayName ?? game.name;
  const meta = [
    game.displayName && game.displayName !== game.name ? game.name : null,
    game.year,
    game.playCount > 0 ? `${game.playCount} ${plural(game.playCount, "rozgrywka", "rozgrywki", "rozgrywek")}` : null,
  ].filter(Boolean);

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <Link href={`/games/${game.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Thumb src={game.thumbnailUrl} title={title} seed={game.id} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{title}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{meta.join(" · ")}</span>
        </span>
      </Link>
      {owned ? (
        <span className="flex items-center gap-1 text-xs font-semibold text-chart-2">
          <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
          Masz ją
        </span>
      ) : (
        <AddButton
          pending={pending}
          label="Dodaj do mojej kolekcji"
          onClick={() =>
            startTransition(async () => {
              await setInCollectionAction(game.id, true);
              setOwned(true);
            })
          }
        />
      )}
    </div>
  );
}

function BggRow({ result, onSelect }: { result: BggResult; onSelect: (selected: Selected) => void }) {
  const router = useRouter();
  const [addedId, setAddedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const meta = [
    result.isExpansion ? "Dodatek" : null,
    result.year,
    result.matchedName !== result.primaryName ? result.primaryName : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => (addedId ? router.push(`/games/${addedId}`) : onSelect({ bggId: result.bggId, name: result.matchedName }))}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <Thumb src={result.thumbnailUrl} title={result.matchedName} seed={String(result.bggId)} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] leading-snug font-semibold">{result.matchedName}</span>
            <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{meta.join(" · ")}</span>
          </span>
        </button>
        {addedId ? (
          <span className="flex items-center gap-1 text-xs font-semibold text-chart-2">
            <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
            Dodana
          </span>
        ) : (
          <AddButton
            pending={pending}
            label={`Dodaj ${result.matchedName} do kolekcji`}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                const res = await addBggGameAction({
                  bggId: result.bggId,
                  displayName: result.matchedName,
                  addToCollection: true,
                });
                if ("error" in res) setError(res.error);
                else setAddedId(res.gameId);
              })
            }
          />
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function AddButton({ pending, label, onClick }: { pending: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={pending}
      onClick={onClick}
      className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-highlight disabled:opacity-60"
    >
      {pending ? (
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
      )}
    </button>
  );
}

function PreviewCard({ preview }: { preview: BggPreview }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(preview.nameOptions[0] ?? preview.primaryName);
  const [own, setOwn] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const players =
    preview.minPlayers && preview.maxPlayers
      ? preview.minPlayers === preview.maxPlayers
        ? `${preview.minPlayers}`
        : `${preview.minPlayers}–${preview.maxPlayers}`
      : "–";
  const facts = [
    { label: "Gracze", value: players },
    { label: "Czas", value: preview.playingTime ? `${preview.playingTime} min` : "–" },
    { label: "Złożoność", value: preview.weight ? `${preview.weight.toFixed(1).replace(".", ",")} / 5` : "–" },
  ];

  return (
    <>
      <section aria-label="Podgląd gry" className="overflow-hidden rounded-[20px] border border-border bg-card">
        <div className="relative h-[168px] bg-secondary">
          {preview.imageUrl ? (
            <>
              <Image src={preview.imageUrl} alt="" fill sizes="512px" className="scale-110 object-cover opacity-40 blur-xl" />
              <Image src={preview.imageUrl} alt="" fill sizes="512px" className="object-contain p-3" />
            </>
          ) : (
            <div className={cn("flex size-full items-end p-4 font-heading text-[40px] font-bold", colorFor(String(preview.bggId)))}>
              {initials(preview.primaryName)}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3.5 p-4">
          <div>
            <h2 className="font-heading text-[22px] font-bold">{preview.primaryName}</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {[preview.isExpansion ? "Dodatek" : null, preview.year, `BGG #${preview.bggId}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-2">
            {facts.map((f) => (
              <div key={f.label} className="rounded-xl bg-secondary p-2.5">
                <dt className="text-xs text-muted-foreground">{f.label}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
          {preview.nameOptions.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="display-name" className="text-[13px] text-muted-foreground">
                Nazwa wyświetlana w aplikacji
              </label>
              <select
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-12 rounded-xl border border-border bg-background px-3 text-[15px] font-medium"
              >
                {preview.nameOptions.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      <label className="flex min-h-11 items-center gap-3 text-[15px]">
        <input
          type="checkbox"
          checked={own}
          onChange={(e) => setOwn(e.target.checked)}
          className="size-[22px] accent-primary"
        />
        Mam tę grę (dodaj do mojej kolekcji)
      </label>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        size="xl"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await addBggGameAction({ bggId: preview.bggId, displayName, addToCollection: own });
            if ("error" in res) setError(res.error);
            else router.push(`/games/${res.gameId}`);
          })
        }
      >
        {pending ? "Dodaję…" : "Dodaj grę"}
      </Button>
    </>
  );
}

/** Fresh search on every new visit (Next.js keeps visited pages mounted). */
export function AddGameFlow() {
  const { bfcacheId } = useRouter();
  return <AddGameFlowInner key={bfcacheId} />;
}
