import type { Metadata } from "next";
import { BackHeader } from "@/components/page-header";
import { ManualGameForm } from "./manual-game-form";

export const metadata: Metadata = { title: "Gra spoza BGG · Planszownik" };

export default function ManualGamePage() {
  return (
    <div className="flex flex-1 flex-col gap-[18px]">
      <BackHeader href="/games/add" title="Gra spoza BGG" />
      <ManualGameForm />
    </div>
  );
}
