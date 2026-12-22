import { Suspense } from "react";
import { NarrowPage } from "@/components/narrow-page";
import { PageSkeleton } from "@/components/page-skeleton";
import { asc, desc } from "drizzle-orm";
import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { setUserRole, setUserStatus } from "./actions";

export const metadata: Metadata = { title: "Administracja · Planszownik" };

const dateFormatter = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "Europe/Warsaw" });

const sectionLabel = "text-[13px] font-semibold tracking-[0.06em] uppercase";

async function AdminContent() {
  const admin = await requireAdmin();
  const users = await db.query.user.findMany({ orderBy: [desc(user.createdAt), asc(user.name)] });

  const pending = users.filter((u) => u.status === "pending");
  const members = users.filter((u) => u.status === "approved").sort((a, b) => a.name.localeCompare(b.name, "pl"));
  const rejected = users.filter((u) => u.status === "rejected");

  return (
    <div className="flex flex-col gap-6">
      <header>
        <div className="text-[13px] text-muted-foreground">Profil › Administracja</div>
        <h1 className="mt-0.5 font-heading text-[28px] font-bold tracking-tight">Konta w grupie</h1>
      </header>

      <section className="flex flex-col gap-2.5">
        <h2 className={`${sectionLabel} text-highlight`}>Czekają na akceptację · {pending.length}</h2>
        {pending.length === 0 && <p className="text-sm text-muted-foreground">Nikt nie czeka na dostęp.</p>}
        {pending.map((u) => (
          <div key={u.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5">
            <div className="flex items-center gap-3">
              <Avatar name={u.name} seed={u.id} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-semibold">{u.name}</div>
                <div className="truncate text-[13px] text-muted-foreground">
                  {u.email} · {dateFormatter.format(u.createdAt)}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <form action={setUserStatus.bind(null, u.id, "rejected")}>
                <Button type="submit" variant="outline" className="h-11 w-full rounded-xl text-[15px]">
                  Odrzuć
                </Button>
              </form>
              <form action={setUserStatus.bind(null, u.id, "approved")}>
                <Button type="submit" className="h-11 w-full rounded-xl text-[15px] font-semibold">
                  Akceptuj
                </Button>
              </form>
            </div>
          </div>
        ))}
      </section>

      <section className="flex flex-col">
        <h2 className={`${sectionLabel} mb-1.5 text-muted-foreground`}>Członkowie · {members.length}</h2>
        {members.map((u) => {
          const isSelf = u.id === admin.id;
          const isAdmin = u.role === "admin";
          return (
            <div key={u.id} className="flex min-h-14 items-center gap-3 border-b border-secondary py-1.5">
              <Avatar name={u.name} seed={u.id} className="size-8 text-xs" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                {u.name}
                {isSelf && " (Ty)"}
              </span>
              {isSelf ? (
                <span className="text-xs font-semibold text-highlight">Admin</span>
              ) : (
                <form action={setUserRole.bind(null, u.id, isAdmin ? "user" : "admin")}>
                  <Button type="submit" variant="ghost" className="h-11 text-xs font-semibold">
                    <span className={isAdmin ? "text-highlight" : "text-muted-foreground"}>
                      {isAdmin ? "Admin · odbierz" : "Gracz · nadaj admina"}
                    </span>
                  </Button>
                </form>
              )}
            </div>
          );
        })}
      </section>

      {rejected.length > 0 && (
        <section className="flex flex-col">
          <h2 className={`${sectionLabel} mb-1.5 text-muted-foreground`}>Odrzuceni · {rejected.length}</h2>
          {rejected.map((u) => (
            <div key={u.id} className="flex min-h-14 items-center gap-3 border-b border-secondary py-1.5">
              <Avatar name={u.name} seed={u.id} muted className="size-8 text-xs" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{u.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
              </span>
              <form action={setUserStatus.bind(null, u.id, "approved")}>
                <Button type="submit" variant="ghost" className="h-11 text-xs font-semibold text-highlight">
                  Przywróć
                </Button>
              </form>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <NarrowPage>
      <Suspense fallback={<PageSkeleton />}>
        <AdminContent />
      </Suspense>
    </NarrowPage>
  );
}
