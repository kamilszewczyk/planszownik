import { Suspense } from "react";
import { NarrowPage } from "@/components/narrow-page";
import { PageSkeleton } from "@/components/page-skeleton";
import { count, eq, isNull, sql } from "drizzle-orm";
import { ChevronRight, Download, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { SignOutButton } from "@/components/sign-out-button";
import { db } from "@/db";
import { col } from "@/db/sql";
import { playParticipant, player, user } from "@/db/schema";
import { requireApprovedUser } from "@/lib/session";
import { GuestsSection } from "./guests-section";

const exportLink =
  "flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-semibold hover:border-muted-foreground/50";
import { InstallApp } from "./install-app";
import { ThemeSwitch } from "./theme-switch";

export const metadata: Metadata = { title: "Profil · Planszownik" };

async function ProfileContent() {
  const current = await requireApprovedUser();
  const isAdmin = current.role === "admin";

  let pendingCount = 0;
  if (isAdmin) {
    const [row] = await db.select({ value: count() }).from(user).where(eq(user.status, "pending"));
    pendingCount = row?.value ?? 0;
  }

  const [guestRows, accounts] = await Promise.all([
    db
      .select({
        id: player.id,
        name: player.name,
        createdById: player.createdById,
        addedBy: sql<string | null>`(select p2.name from ${player} p2 where p2.user_id = ${col(player.createdById)})`,
        plays: sql<number>`(select count(*)::int from ${playParticipant} where ${col(playParticipant.playerId)} = ${col(player.id)})`,
      })
      .from(player)
      .where(isNull(player.userId)),
    db.query.user.findMany({ where: eq(user.status, "approved"), columns: { id: true, name: true, email: true } }),
  ]);
  const guests = guestRows
    .map((g) => ({
      id: g.id,
      name: g.name,
      plays: g.plays,
      addedBy: g.createdById === current.id ? "Ty" : g.addedBy,
      manageable: isAdmin || g.createdById === current.id,
    }))
    .sort((a, b) => Number(b.manageable) - Number(a.manageable) || b.plays - a.plays);
  const accountOptions = accounts
    .map((a) => ({ id: a.id, label: `${a.name} (${a.email})` }))
    .sort((a, b) => a.label.localeCompare(b.label, "pl"));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-3.5">
        <Avatar name={current.name} seed={current.id} className="size-16 text-[22px]" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-heading text-[26px] font-bold">{current.name}</h1>
          <div className="truncate text-[13px] text-muted-foreground">
            {current.email}
            {isAdmin && " · Admin"}
          </div>
        </div>
      </header>

      {isAdmin && (
        <Link
          href="/admin"
          className="flex items-center gap-3 rounded-2xl border border-primary bg-win-surface px-4 py-3.5"
        >
          <ShieldCheck className="size-[22px] text-highlight" strokeWidth={1.9} aria-hidden="true" />
          <span className="flex-1 text-[15px] font-semibold">Administracja</span>
          {pendingCount > 0 ? (
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
              {pendingCount} {pendingCount === 1 ? "czeka" : "czekają"}
            </span>
          ) : (
            <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
        </Link>
      )}

      <GuestsSection guests={guests} accounts={accountOptions} />

      <section className="flex flex-col gap-2.5">
        <h2 className="font-heading text-xl font-semibold">Wasze dane</h2>
        <p className="text-sm text-muted-foreground">Wszystkie rozgrywki grupy do pobrania, np. jako kopia zapasowa.</p>
        <div className="grid grid-cols-2 gap-2">
          {/* Plain links: the browser downloads the file. */}
          <a href="/api/export?format=csv" download className={exportLink}>
            <Download className="size-4" aria-hidden="true" />
            Pobierz CSV
          </a>
          <a href="/api/export?format=json" download className={exportLink}>
            <Download className="size-4" aria-hidden="true" />
            Kopia (JSON)
          </a>
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="font-heading text-xl font-semibold">Ustawienia</h2>
        <ThemeSwitch />
        <InstallApp />
        <SignOutButton />
      </section>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <NarrowPage>
      <Suspense fallback={<PageSkeleton />}>
        <ProfileContent />
      </Suspense>
    </NarrowPage>
  );
}
