import { BottomNav } from "@/components/bottom-nav";
import { SideNav } from "@/components/side-nav";
import { TimerBar } from "@/components/timer-bar";
import { cn } from "@/lib/utils";
import { findRunningPlay, getPlayerForUser } from "@/lib/plays";
import { requireApprovedUser } from "@/lib/session";

// Auth gating reads the session on every request, so there is no static shell to show first.
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireApprovedUser();
  const me = await getPlayerForUser(user.id);
  const running = await findRunningPlay(user.id, me.id);

  return (
    <>
      <SideNav isAdmin={user.role === "admin"} />
      <div className="flex flex-1 flex-col lg:pl-60">
        <div
          className={cn(
            "mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[calc(env(safe-area-inset-top)+40px)] lg:max-w-6xl lg:px-10 lg:pt-10 lg:pb-16",
            running ? "pb-[calc(env(safe-area-inset-bottom)+176px)]" : "pb-[calc(env(safe-area-inset-bottom)+108px)]",
          )}
        >
          {children}
        </div>
      </div>
      {running && (
        <TimerBar
          play={{
            id: running.id,
            gameId: running.gameId,
            title: running.gameDisplayName ?? running.gameName,
            thumbnailUrl: running.thumbnailUrl,
            startedAt: running.startedAt!.toISOString(),
            pausedAt: running.pausedAt?.toISOString() ?? null,
            pausedSeconds: running.pausedSeconds,
          }}
        />
      )}
      <BottomNav />
    </>
  );
}
