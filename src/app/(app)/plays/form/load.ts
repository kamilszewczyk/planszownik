import "server-only";
import { toDayKey } from "@/lib/format";
import { getPlayerForUser, listPlayerOptions, listPlayFormGames } from "@/lib/plays";

/** Data every play form needs. */
export async function loadPlayFormData(userId: string) {
  const me = await getPlayerForUser(userId);
  const [games, players] = await Promise.all([listPlayFormGames(userId), listPlayerOptions(me.id)]);
  return { games, players, myPlayerId: me.id, today: toDayKey(new Date()) };
}
