import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "";

function createDb() {
  // Pool (WebSocket) driver, so we can use transactions, e.g. when merging a guest into an account.
  if (!isLocalDatabase(url)) return drizzleNeon({ client: new NeonPool({ connectionString: url }), schema });
  // Local Postgres from docker-compose (dev mode and E2E tests). Same query API, so the type is shared.
  return drizzlePg({ client: new PgPool({ connectionString: url }), schema }) as unknown as ReturnType<
    typeof drizzleNeon<typeof schema>
  >;
}

export function isLocalDatabase(connectionString: string) {
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(connectionString).hostname);
  } catch {
    return false;
  }
}

export const db = createDb();
