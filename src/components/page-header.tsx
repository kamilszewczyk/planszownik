import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function BackHeader({ href, title }: { href: string; title: string }) {
  return (
    <header className="flex items-center gap-2">
      <Link href={href} aria-label="Wróć" className="-ml-2.5 flex size-11 items-center justify-center">
        <ChevronLeft className="size-6" aria-hidden="true" />
      </Link>
      <h1 className="font-heading text-2xl font-bold">{title}</h1>
    </header>
  );
}
