import { Hourglass, ShieldX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/session";

// Reads the session to decide where to send the user; nothing useful to show before that.
export const instant = false;

export const metadata: Metadata = { title: "Czekasz na akceptację · Planszownik" };

export default async function PendingPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");
  if (current.status === "approved") redirect("/");

  const rejected = current.status === "rejected";

  return (
    <main className="flex min-h-dvh flex-col px-7 pt-[calc(env(safe-area-inset-top)+56px)] pb-[calc(env(safe-area-inset-bottom)+40px)]">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <div className="flex size-28 items-center justify-center rounded-[32px] border border-border bg-card">
          {rejected ? (
            <ShieldX className="size-13 text-destructive" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <Hourglass className="size-13 text-highlight" strokeWidth={1.6} aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-col gap-2.5">
          <h1 className="font-heading text-3xl leading-tight font-bold tracking-tight">
            {rejected ? "Brak dostępu" : "Czekasz na akceptację"}
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            {rejected
              ? "Administrator nie przyznał temu kontu dostępu do grupy. Jeśli to pomyłka, odezwij się do niego."
              : "Twoje konto jest gotowe. Gdy administrator je zatwierdzi, zobaczysz gry i wyniki grupy."}
          </p>
        </div>
        <div className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left">
          <Avatar name={current.name} seed={current.id} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold">{current.name}</div>
            <div className="truncate text-[13px] text-muted-foreground">{current.email}</div>
          </div>
          {!rejected && (
            <span className="rounded-full bg-win-surface px-2.5 py-1 text-xs font-semibold text-highlight">Oczekuje</span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {!rejected && (
          <Link href="/pending" className={buttonVariants({ size: "xl", className: "w-full" })}>
            Sprawdź ponownie
          </Link>
        )}
        <SignOutButton />
      </div>
    </main>
  );
}
