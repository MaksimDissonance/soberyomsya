"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { requireActionUser } from "@/lib/auth/action-guards";
import { markAllNotificationsRead } from "@/lib/notifications/service";

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await requireActionUser("/notifications");
  markAllNotificationsRead(getDb(), user.id, new Date());
  revalidatePath("/", "layout");
  redirect("/notifications?read=1");
}
