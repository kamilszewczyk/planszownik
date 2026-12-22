import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-7 text-center">
      <h1 className="font-heading text-3xl font-bold">Nie ma takiej strony</h1>
      <p className="text-muted-foreground">Może została usunięta albo link jest niepełny.</p>
      <Link href="/" className={buttonVariants({ size: "xl" })}>
        Wróć na start
      </Link>
    </main>
  );
}
