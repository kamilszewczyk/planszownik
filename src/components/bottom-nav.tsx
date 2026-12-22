"use client";

import { ChartColumn, House, LayoutGrid, Plus, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const LEFT: NavItem[] = [
  { href: "/", label: "Start", icon: House },
  { href: "/games", label: "Gry", icon: LayoutGrid },
];
const RIGHT: NavItem[] = [
  { href: "/stats", label: "Statystyki", icon: ChartColumn },
  { href: "/profile", label: "Profil", icon: UserRound },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function BottomNav() {
  const pathname = usePathname();

  const renderItem = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-12 w-16 flex-col items-center gap-1 text-[11px] font-semibold",
          active ? "text-highlight" : "text-muted-foreground",
        )}
      >
        <Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />
        {label}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Główna nawigacja"
      className="fixed inset-x-0 bottom-0 z-40 border-t lg:hidden border-border bg-sidebar pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex h-[74px] max-w-lg items-start justify-around px-2 pt-2.5">
        {LEFT.map(renderItem)}
        <Link
          href="/plays/new"
          aria-label="Dodaj rozgrywkę"
          className="-mt-6 flex size-14 items-center justify-center rounded-[18px] border-4 border-background bg-primary text-primary-foreground"
        >
          <Plus className="size-6" strokeWidth={2.4} aria-hidden="true" />
        </Link>
        {RIGHT.map(renderItem)}
      </div>
    </nav>
  );
}
