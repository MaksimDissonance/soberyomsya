"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import {
  adminHideActivity,
  adminRevokeUserSessions,
  adminSetChatClosed,
  adminSetOrganizerVerified,
  adminSetReportStatus,
  adminSetUserBanned,
  adminUnhideActivity,
} from "@/lib/admin/service";
import { adminDeleteMessage } from "@/lib/chat/service";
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
  revalidatePath("/admin/audit");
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
  revalidatePath("/admin/activities");
  revalidatePath("/admin/audit");
  return { ok: true, message: "Встреча или событие скрыты из афиши." };
}

export async function adminUnhideActivityAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/activities");
  const activityId = formString(formData, "activityId");
  try {
    adminUnhideActivity(getDb(), user.id, activityId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }
  revalidatePath("/", "layout");
  revalidatePath("/admin/activities");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/audit");
  return { ok: true, message: "Активность возвращена в афишу." };
}

export async function adminSetChatClosedAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/chats");
  const activityId = formString(formData, "activityId");
  const closed = formString(formData, "closed") === "true";
  try {
    adminSetChatClosed(getDb(), user.id, activityId, closed, new Date());
  } catch (error) {
    return errorToFormState(error);
  }
  revalidatePath("/admin/chats");
  revalidatePath(`/admin/chats/${activityId}`);
  revalidatePath(`/activities/${activityId}`);
  revalidatePath("/admin/activities");
  revalidatePath("/admin/audit");
  return {
    ok: true,
    message: closed
      ? "Чат закрыт: участники могут читать сообщения, но не писать."
      : "Чат снова открыт для участников.",
  };
}

export async function adminDeleteMessageAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/chats");
  const messageId = Number(formString(formData, "messageId"));
  if (!Number.isInteger(messageId) || messageId <= 0) {
    return { ok: false, message: "Некорректный номер сообщения." };
  }
  let activityId: string;
  try {
    activityId = adminDeleteMessage(getDb(), user.id, messageId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }
  revalidatePath("/admin/chats");
  revalidatePath(`/admin/chats/${activityId}`);
  revalidatePath(`/activities/${activityId}`);
  revalidatePath("/admin/audit");
  return { ok: true, message: "Сообщение удалено." };
}

export async function adminRevokeUserSessionsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireAdminAction("/admin/users");
  const userId = formString(formData, "userId");
  let count: number;
  try {
    count = adminRevokeUserSessions(getDb(), user.id, userId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }
  revalidatePath("/admin/users");
  revalidatePath("/admin/audit");
  return {
    ok: true,
    message: count > 0 ? `Завершено сессий: ${count}.` : "Активных сессий не было.",
  };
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
  revalidatePath("/admin/audit");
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
  revalidatePath("/admin/audit");
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: verified
      ? "Организатор подтверждён — бейдж появится в профиле и на встречах."
      : "Подтверждение организатора снято.",
  };
}
