"use client";

import { ChartColumn, History, House, LayoutGrid, Plus, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

const ITEMS: NavItem[] = [
  { href: "/", label: "Start", icon: House },
  { href: "/games", label: "Gry", icon: LayoutGrid },
  { href: "/plays", label: "Historia", icon: History },
  { href: "/stats", label: "Statystyki", icon: ChartColumn },
  { href: "/profile", label: "Profil", icon: UserRound },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/plays") return pathname.startsWith("/plays") && pathname !== "/plays/new";
  return pathname.startsWith(href);
}

/** Desktop navigation (lg and up); phones use BottomNav. */
export function SideNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = isAdmin ? [...ITEMS, { href: "/admin", label: "Administracja", icon: ShieldCheck }] : ITEMS;

  return (
    <nav
      aria-label="Główna nawigacja"
      className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-6 border-r border-border bg-sidebar px-4 py-7 lg:flex"
    >
      <Link href="/" className="px-2">
        <Logo />
      </Link>
      <Link
        href="/plays/new"
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
      >
        <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
        Nowa rozgrywka
      </Link>
      <ul className="flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold",
                  active ? "bg-accent text-highlight" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
