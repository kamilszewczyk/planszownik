import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
    facebook: {
      clientId: process.env.FACEBOOK_CLIENT_ID ?? "",
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET ?? "",
    },
  },
  account: {
    // Same person signing in with Google and Facebook (same e-mail) gets one account.
    accountLinking: { enabled: true, trustedProviders: ["google", "facebook"] },
  },
  user: {
    additionalFields: {
      status: { type: "string", required: false, defaultValue: "pending", input: false },
      role: { type: "string", required: false, defaultValue: "user", input: false },
    },
  },
  session: {
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const isAdmin = adminEmails().includes(user.email.toLowerCase());
          return {
            data: {
              ...user,
              status: isAdmin ? "approved" : "pending",
              role: isAdmin ? "admin" : "user",
            },
          };
        },
        after: async (user) => {
          // Every account gets its own player record, used in plays and stats.
          await db.insert(schema.player).values({
            userId: user.id,
            name: user.name.split(" ")[0] || user.name,
            createdById: user.id,
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
