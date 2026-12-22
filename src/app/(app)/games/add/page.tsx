import type { Metadata } from "next";
import { BackHeader } from "@/components/page-header";
import { AddGameFlow } from "./add-game-flow";

export const metadata: Metadata = { title: "Dodaj grę · Planszownik" };

export default function AddGamePage() {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <BackHeader href="/games" title="Dodaj grę" />
      <AddGameFlow />
    </div>
  );
}
