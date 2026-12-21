export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-heading text-[28px] font-bold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">Ten ekran jest w budowie.</p>
    </div>
  );
}
