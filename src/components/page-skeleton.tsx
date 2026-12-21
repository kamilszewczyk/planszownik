/** Neutral loading placeholder shown while a page's data streams in. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Ładowanie" className="flex animate-pulse flex-col gap-6">
      <div className="h-9 w-48 rounded-lg bg-card" />
      <div className="h-28 rounded-2xl bg-card" />
      <div className="h-20 rounded-2xl bg-card" />
      <div className="h-20 rounded-2xl bg-card" />
    </div>
  );
}
