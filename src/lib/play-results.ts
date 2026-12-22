// Pure scoring helpers used by the play form and when saving a play.

/** Standard competition ranking by score, highest first: 168, 151, 151, 122 → 1, 2, 2, 4. Null scores get null. */
export function positionsByScore(scores: (number | null)[]): (number | null)[] {
  return scores.map((score) => (score === null ? null : 1 + scores.filter((s) => s !== null && s > score).length));
}

/** Who wins by points: everyone with the top score (ties share the win). Nobody when no scores are entered. */
export function winnersByScore(scores: (number | null)[]): boolean[] {
  const entered = scores.filter((s): s is number => s !== null);
  if (entered.length === 0) return scores.map(() => false);
  const top = Math.max(...entered);
  return scores.map((s) => s === top);
}

/** Parses a score typed by the user ("", "-5", "168"); null when empty or invalid. */
export function parseScore(text: string): number | null {
  const trimmed = text.trim().replace(/\s/g, "");
  if (!/^-?\d{1,7}$/.test(trimmed)) return null;
  return Number(trimmed);
}
