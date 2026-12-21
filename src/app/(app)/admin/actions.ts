"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireAdmin } from "@/lib/session";

type UserStatus = (typeof user.$inferSelect)["status"];
type UserRole = (typeof user.$inferSelect)["role"];

const STATUSES: UserStatus[] = ["pending", "approved", "rejected"];
const ROLES: UserRole[] = ["user", "admin"];

export async function setUserStatus(userId: string, status: UserStatus) {
  const admin = await requireAdmin();
  if (!STATUSES.includes(status)) throw new Error("Invalid status");
  if (userId === admin.id) throw new Error("Admins cannot change their own status");
  await db.update(user).set({ status }).where(eq(user.id, userId));
  revalidatePath("/admin");
  revalidatePath("/profile");
}

export async function setUserRole(userId: string, role: UserRole) {
  const admin = await requireAdmin();
  if (!ROLES.includes(role)) throw new Error("Invalid role");
  if (userId === admin.id) throw new Error("Admins cannot change their own role");
  await db.update(user).set({ role }).where(eq(user.id, userId));
  revalidatePath("/admin");
}
