"use client";

import { Share, Smartphone } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type Platform = "installed" | "ios" | "android" | "other";

function detect(): Platform {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return "ios";
  if (/Android/i.test(navigator.userAgent)) return "android";
  return "other";
}

const noop = () => () => {};

/** "Add to home screen" help; hidden when already running as an installed app. */
export function InstallApp() {
  const platform = useSyncExternalStore(noop, detect, () => "installed" as Platform);
  const [installed, setInstalled] = useState(false);
  if (platform === "installed" || installed) return null;

  async function install() {
    const prompt = (window as Window & { __installPrompt?: InstallPromptEvent }).__installPrompt;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") setInstalled(true);
  }
  const canPrompt = Boolean((window as Window & { __installPrompt?: InstallPromptEvent }).__installPrompt);

  return (
    <section className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold">
        <Smartphone className="size-5 text-highlight" aria-hidden="true" />
        Planszownik jako aplikacja
      </h2>
      {canPrompt ? (
        <>
          <p className="text-sm text-muted-foreground">Dodaj ikonę na ekran główny. Aplikacja otworzy się na pełnym ekranie.</p>
          <Button onClick={install} className="h-11 rounded-xl font-semibold">
            Zainstaluj
          </Button>
        </>
      ) : platform === "ios" ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          W Safari stuknij <Share className="inline size-4 align-text-bottom" aria-label="Udostępnij" /> Udostępnij, a potem
          „Do ekranu początkowego”.
        </p>
      ) : platform === "android" ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          W Chrome otwórz menu ⋮ i wybierz „Zainstaluj aplikację” albo „Dodaj do ekranu głównego”.
        </p>
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Na telefonie otwórz tę stronę i dodaj ją do ekranu głównego: na iPhonie w Safari przez Udostępnij → „Do ekranu
          początkowego”, na Androidzie w Chrome przez menu ⋮ → „Zainstaluj aplikację”.
        </p>
      )}
    </section>
  );
}
