import { redirect } from "next/navigation";
import type { CurrentUser } from "@/lib/types";
import { getCurrentUser } from "./current-user";

export async function requireActionUser(nextPath: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireCompleteActionUser(nextPath: string): Promise<CurrentUser> {
  const user = await requireActionUser(nextPath);
  if (!user.displayName.trim()) {
    redirect(`/welcome?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

export async function requireAdminAction(nextPath = "/admin"): Promise<CurrentUser> {
  const user = await requireCompleteActionUser(nextPath);
  if (user.role !== "admin") redirect("/");
  return user;
}
