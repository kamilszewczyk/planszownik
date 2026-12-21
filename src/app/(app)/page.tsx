import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireApprovedUser } from "@/lib/session";

const dateFormatter = new Intl.DateTimeFormat("pl-PL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/Warsaw",
});

async function HomeContent() {
  const current = await requireApprovedUser();
  const firstName = current.name.split(" ")[0];
  const today = dateFormatter.format(new Date());

  return (
    <header>
      <div className="text-sm text-muted-foreground first-letter:uppercase">{today}</div>
      <h1 className="mt-0.5 font-heading text-[28px] font-bold tracking-tight">Cześć, {firstName}</h1>
    </header>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
