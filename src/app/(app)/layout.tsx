import { BottomNav } from "@/components/bottom-nav";
import { requireApprovedUser } from "@/lib/session";

// Auth gating reads the session on every request, so there is no static shell to show first.
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireApprovedUser();
  return (
    <>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[calc(env(safe-area-inset-top)+40px)] pb-[calc(env(safe-area-inset-bottom)+108px)]">
        {children}
      </div>
      <BottomNav />
    </>
  );
}
