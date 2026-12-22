/** Polish plural form: 1 gra, 2 gry, 5 gier, 22 gry, 12 gier. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const lastTwo = n % 100;
  const last = n % 10;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

/** 45 → "45 min", 90 → "1 h 30", 120 → "2 h". */
export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

export function formatPlayers(min: number | null, max: number | null): string | null {
  if (!min && !max) return null;
  if (!min || !max || min === max) return `${min ?? max} ${plural(min ?? max ?? 0, "gracz", "graczy", "graczy")}`;
  return `${min}–${max} graczy`;
}
