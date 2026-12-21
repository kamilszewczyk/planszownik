import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/lib/auth";

export type CurrentUser = typeof user.$inferSelect;

/**
 * Returns the signed-in user, read fresh from the database.
 * Status and role are not taken from the (cached) session cookie, so approval takes effect immediately.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const row = await db.query.user.findFirst({ where: eq(user.id, session.user.id) });
  return row ?? null;
});

export async function requireApprovedUser(): Promise<CurrentUser> {
  const current = await getCurrentUser();
  if (!current) redirect("/login");
  if (current.status !== "approved") redirect("/pending");
  return current;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const current = await requireApprovedUser();
  if (current.role !== "admin") redirect("/");
  return current;
}
