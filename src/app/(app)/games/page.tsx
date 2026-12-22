import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { buttonVariants } from "@/components/ui/button";
import { listGames } from "@/lib/games";
import { requireApprovedUser } from "@/lib/session";
import { GamesBrowser } from "./games-browser";

export const metadata: Metadata = { title: "Gry · Planszownik" };

async function GamesContent() {
  const user = await requireApprovedUser();
  const games = await listGames(user.id);
  return <GamesBrowser games={games} />;
}

export default function GamesPage() {
  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <h1 className="font-heading text-[28px] font-bold tracking-tight">Gry</h1>
        <Link href="/games/add" className={buttonVariants({ className: "h-11 rounded-xl px-4 text-[15px] font-semibold" })}>
          <Plus className="size-[18px]" strokeWidth={2.4} aria-hidden="true" />
          Dodaj grę
        </Link>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <GamesContent />
      </Suspense>
    </div>
  );
}
