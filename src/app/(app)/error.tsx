"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <h1 className="font-heading text-2xl font-bold">Coś poszło nie tak</h1>
      <p className="text-muted-foreground">Spróbuj jeszcze raz. Jeśli błąd się powtarza, daj znać administratorowi.</p>
      <Button size="xl" onClick={() => retry()}>
        Spróbuj ponownie
      </Button>
    </div>
  );
}
