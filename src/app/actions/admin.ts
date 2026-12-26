"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import {
  adminHideActivity,
  adminSetOrganizerVerified,
  adminSetReportStatus,
  adminSetUserBanned,
} from "@/lib/admin/service";
import { requireAdminAction } from "@/lib/auth/action-guards";
import { errorToFormState, formString, type FormState } from "@/lib/forms";

export async function adminSetReportStatusAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/reports");
  const reportId = formString(formData, "reportId");
  const status = formString(formData, "status");

  try {
    adminSetReportStatus(getDb(), user.id, reportId, status);
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/admin/reports");
  revalidatePath("/admin");
  return { ok: true, message: "Статус жалобы обновлён." };
}

export async function adminHideActivityAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/reports");
  const activityId = formString(formData, "activityId");

  try {
    adminHideActivity(getDb(), user.id, activityId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/", "layout");
  revalidatePath("/admin/reports");
  return { ok: true, message: "Встреча или событие скрыты из афиши." };
}

export async function adminSetUserBannedAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/users");
  const userId = formString(formData, "userId");
  const banned = formString(formData, "banned") === "true";

  try {
    adminSetUserBanned(getDb(), user.id, userId, banned, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/admin/users");
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: banned ? "Пользователь заблокирован." : "Пользователь разблокирован.",
  };
}

export async function adminSetOrganizerVerifiedAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/users");
  const userId = formString(formData, "userId");
  const verified = formString(formData, "verified") === "true";

  try {
    adminSetOrganizerVerified(getDb(), user.id, userId, verified, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/admin/users");
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: verified
      ? "Организатор подтверждён — бейдж появится в профиле и на встречах."
      : "Подтверждение организатора снято.",
  };
}
