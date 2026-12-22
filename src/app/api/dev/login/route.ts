import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, isLocalDatabase } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { DEV_ACCOUNTS, isDevMode, type DevAccount } from "@/lib/dev";

/** Dev mode only: signs in as a seeded test account, without Google. 404 everywhere else. */
export async function GET(request: NextRequest) {
  if (!isDevMode() || !isLocalDatabase(process.env.DATABASE_URL ?? "")) {
    return new Response("Not found", { status: 404 });
  }
  const as = (request.nextUrl.searchParams.get("as") ?? "admin") as DevAccount;
  const account = DEV_ACCOUNTS[as];
  if (!account) return new Response("Unknown account", { status: 400 });

  const row = await db.query.user.findFirst({ where: eq(user.email, account.email), columns: { id: true } });
  if (!row) return new Response("Run npm run dev:setup first", { status: 500 });

  const ctx = await auth.$context;
  const session = await ctx.internalAdapter.createSession(row.id, false);
  const signed = `${session.token}.${await makeSignature(session.token, ctx.secret)}`;

  const response = NextResponse.redirect(new URL(request.nextUrl.searchParams.get("next") ?? "/", request.url));
  const cookie = ctx.authCookies.sessionToken;
  response.cookies.set(cookie.name, signed, { path: "/", httpOnly: true, sameSite: "lax", secure: false });
  return response;
}
