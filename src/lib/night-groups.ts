// Pure game-night grouping (no imports, so scripts can use it directly).

export type NightCandidate = { id: string; day: string; playerIds: string[] };

/**
 * Plays of the same day that share at least one player (directly or through another play)
 * form one game night. Only groups of two or more plays count as a night.
 */
export function groupIntoNights<T extends NightCandidate>(plays: T[]): T[][] {
  const parent = new Map(plays.map((p) => [p.id, p.id]));
  const find = (id: string): string => {
    const up = parent.get(id)!;
    if (up === id) return id;
    const root = find(up);
    parent.set(id, root);
    return root;
  };

  // Union plays of one day through their players.
  const firstPlayBySeat = new Map<string, string>();
  for (const p of plays) {
    for (const playerId of p.playerIds) {
      const key = `${p.day}|${playerId}`;
      const other = firstPlayBySeat.get(key);
      if (other) parent.set(find(p.id), find(other));
      else firstPlayBySeat.set(key, p.id);
    }
  }

  const groups = new Map<string, T[]>();
  for (const p of plays) {
    const root = find(p.id);
    groups.set(root, [...(groups.get(root) ?? []), p]);
  }
  return [...groups.values()].filter((g) => g.length >= 2);
}

export type HistoryItem<T> = { kind: "play"; play: T } | { kind: "night"; nightId: string; plays: T[] };

/**
 * Turns a newest-first list of plays into list items: plays of one night become a single item
 * (at the position of its newest play). A night with only one visible play stays a plain play.
 */
export function groupByNight<T extends { nightId: string | null }>(plays: T[]): HistoryItem<T>[] {
  const counts = new Map<string, number>();
  for (const p of plays) if (p.nightId) counts.set(p.nightId, (counts.get(p.nightId) ?? 0) + 1);

  const items: HistoryItem<T>[] = [];
  const nightItems = new Map<string, { kind: "night"; nightId: string; plays: T[] }>();
  for (const p of plays) {
    if (!p.nightId || counts.get(p.nightId)! < 2) {
      items.push({ kind: "play", play: p });
      continue;
    }
    const existing = nightItems.get(p.nightId);
    if (existing) existing.plays.push(p);
    else {
      const item = { kind: "night" as const, nightId: p.nightId, plays: [p] };
      nightItems.set(p.nightId, item);
      items.push(item);
    }
  }
  return items;
}

export type NightChampion = { playerId: string; wins: number };

/** Players with the most wins in the night (ties share the title); nobody if no one won. */
export function nightChampions(participants: { playerId: string; isWinner: boolean }[]): NightChampion[] {
  const wins = new Map<string, number>();
  for (const p of participants) wins.set(p.playerId, (wins.get(p.playerId) ?? 0) + Number(p.isWinner));
  const best = Math.max(0, ...wins.values());
  if (best === 0) return [];
  return [...wins].filter(([, w]) => w === best).map(([playerId, w]) => ({ playerId, wins: w }));
}
