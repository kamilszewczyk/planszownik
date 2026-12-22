"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";

/** Whose statistics to show. */
export function PlayerSelect({ value, options }: { value: string; options: { id: string; label: string; href: string }[] }) {
  const router = useRouter();
  return (
    <label className="relative flex h-10 max-w-[55%] items-center rounded-full border border-border bg-card">
      <span className="sr-only">Gracz</span>
      <select
        value={value}
        onChange={(e) => {
          const option = options.find((o) => o.id === e.target.value);
          if (option) router.replace(option.href, { scroll: false });
        }}
        className="h-full min-w-0 appearance-none truncate rounded-full bg-transparent pr-8 pl-3.5 text-sm font-semibold"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-muted-foreground" aria-hidden="true" />
    </label>
  );
}
