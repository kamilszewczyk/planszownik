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

/** 45 → "45 min", 60 → "1 godz.", 165 → "2 godz. 45 min" (as in the play form and history). */
export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} godz.` : `${h} godz. ${m} min`;
}

const WARSAW = "Europe/Warsaw";
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: WARSAW });
const shortDate = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: WARSAW });
const longDate = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", timeZone: WARSAW });

/** Calendar day (YYYY-MM-DD) in the group's time zone. */
export function toDayKey(date: Date): string {
  return dayKey.format(date);
}

/** "Dziś", "Wczoraj", "17 gru" (or "17 grudnia" with `long`). */
export function formatRelativeDay(date: Date, now = new Date(), long = false): string {
  const day = toDayKey(date);
  if (day === toDayKey(now)) return "Dziś";
  if (day === toDayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000))) return "Wczoraj";
  return (long ? longDate : shortDate).format(date);
}
