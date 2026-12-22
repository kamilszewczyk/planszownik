"use client";

import { ChevronDown, UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { createGuestAction, deleteGuestAction, mergeGuestAction, renameGuestAction } from "./guest-actions";

export type GuestRow = { id: string; name: string; plays: number; addedBy: string | null; manageable: boolean };
export type AccountOption = { id: string; label: string };

const inputClass = "h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-primary";

export function GuestsSection({ guests, accounts }: { guests: GuestRow[]; accounts: AccountOption[] }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function create() {
    startTransition(async () => {
      const res = await createGuestAction(name);
      if ("error" in res) return setError(res.error);
      setName("");
      setAdding(false);
      setError(null);
    });
  }

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-xl font-semibold">Goście</h2>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-highlight"
        >
          <UserPlus className="size-4" aria-hidden="true" />
          Dodaj gościa
        </button>
      </div>

      {adding && (
        <div className="flex gap-2">
          <label htmlFor="new-guest" className="sr-only">
            Imię gościa
          </label>
          <input
            id="new-guest"
            autoFocus
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && create()}
            placeholder="Imię gościa"
            className={inputClass}
          />
          <Button onClick={create} disabled={pending} className="h-11 rounded-xl px-4">
            Dodaj
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {guests.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Goście to osoby bez konta. Dodasz ich też w trakcie zapisywania rozgrywki.
        </p>
      )}
      {guests.map((g) => (
        <GuestCard key={g.id} guest={g} accounts={accounts} />
      ))}
      {guests.length > 0 && (
        <p className="text-[13px] leading-normal text-muted-foreground">
          Gdy gość założy konto, połącz go z nim: jego rozgrywki i statystyki przejdą na konto.
        </p>
      )}
    </section>
  );
}

function GuestCard({ guest, accounts }: { guest: GuestRow; accounts: AccountOption[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(guest.name);
  const [target, setTarget] = useState(accounts[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<{ ok: true } | { error: string }>) =>
    startTransition(async () => {
      const res = await action();
      setError("error" in res ? res.error : null);
    });

  const meta = [
    `${guest.plays} ${plural(guest.plays, "rozgrywka", "rozgrywki", "rozgrywek")}`,
    guest.addedBy === "Ty" ? "dodany przez Ciebie" : guest.addedBy ? `dodał(a) ${guest.addedBy}` : null,
  ].filter(Boolean);

  return (
    <div className={cn("rounded-2xl border bg-card", open ? "border-primary" : "border-border")}>
      <button
        type="button"
        aria-expanded={open}
        disabled={!guest.manageable}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 p-3 text-left"
      >
        <Avatar name={guest.name} seed={guest.id} muted />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{guest.name}</span>
          <span className="block truncate text-[13px] text-muted-foreground">{meta.join(" · ")}</span>
        </span>
        {guest.manageable && (
          <ChevronDown className={cn("size-5 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="flex flex-col gap-3 border-t border-border p-3">
          <div className="flex gap-2">
            <label htmlFor={`rename-${guest.id}`} className="sr-only">
              Imię
            </label>
            <input
              id={`rename-${guest.id}`}
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
            <Button
              variant="outline"
              disabled={pending || name.trim() === guest.name}
              onClick={() => run(() => renameGuestAction(guest.id, name))}
              className="h-11 rounded-xl px-4"
            >
              Zmień
            </Button>
          </div>

          {accounts.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`link-${guest.id}`} className="text-[13px] text-muted-foreground">
                Połącz z kontem
              </label>
              <select
                id={`link-${guest.id}`}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="h-11 rounded-xl border border-border bg-background px-3 text-[15px]"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              <Button
                disabled={pending || !target}
                onClick={() => {
                  const label = accounts.find((a) => a.id === target)?.label;
                  if (confirm(`Przenieść rozgrywki gościa ${guest.name} na konto ${label}? Gość zniknie z listy.`))
                    run(() => mergeGuestAction(guest.id, target));
                }}
                className="h-11 rounded-xl font-semibold"
              >
                {guest.plays > 0
                  ? `Przenieś ${guest.plays} ${plural(guest.plays, "rozgrywkę", "rozgrywki", "rozgrywek")} na konto`
                  : "Połącz z kontem"}
              </Button>
            </div>
          )}

          {guest.plays === 0 && (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => deleteGuestAction(guest.id))}
              className="h-11 rounded-xl"
            >
              Usuń gościa
            </Button>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
