import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import type { CurrentUser } from "@/lib/types";
import { readSessionToken } from "./cookies";
import { getSessionUser } from "./service";

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = await readSessionToken();
  if (!token) return null;
  return getSessionUser(getDb(), token, new Date());
}

export async function requireUserPage(nextPath: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireCompleteUserPage(nextPath: string): Promise<CurrentUser> {
  const user = await requireUserPage(nextPath);
  if (!user.displayName.trim()) {
    redirect(`/welcome?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await requireCompleteUserPage("/admin");
  if (user.role !== "admin") redirect("/");
  return user;
}
