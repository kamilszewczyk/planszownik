// Dev mode: local database, test logins without Google, photos on disk. Never active in production.

type Env = Record<string, string | undefined>;

export function isDevMode(env: Env = process.env): boolean {
  return env.DEV_LOGIN === "1" && env.NODE_ENV !== "production" && !env.VERCEL;
}

/** Seeded test accounts (see scripts/seed-dev.ts). */
export const DEV_ACCOUNTS = {
  admin: { email: "admin@dev.local", label: "admin" },
  member: { email: "ola@dev.local", label: "członek" },
  pending: { email: "nowy@dev.local", label: "oczekujący" },
} as const;

export type DevAccount = keyof typeof DEV_ACCOUNTS;
