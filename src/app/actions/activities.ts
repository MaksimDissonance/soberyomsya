"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { YM_GOALS } from "@/lib/analytics";
import {
  cancelActivity,
  createActivity,
  joinActivity,
  leaveActivity,
  markAttendance,
  transferOrganizerAndLeave,
} from "@/lib/activities/service";
import { requireCompleteActionUser } from "@/lib/auth/action-guards";
import { errorToFormState, formString, valuesFromFormData, type FormState } from "@/lib/forms";

const ACTIVITY_FORM_KEYS = [
  "kind",
  "title",
  "description",
  "category",
  "date",
  "time",
  "city",
  "district",
  "place",
  "maxParticipants",
  "minParticipants",
  "sourceUrl",
] as const;

export async function createActivityAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const values = valuesFromFormData(formData, ACTIVITY_FORM_KEYS);
  const user = await requireCompleteActionUser("/activities/new");

  let activityId: string;
  try {
    activityId = createActivity(
      getDb(),
      user.id,
      {
        kind: values.kind ?? "",
        title: values.title ?? "",
        description: values.description ?? "",
        category: values.category ?? "",
        date: values.date ?? "",
        time: values.time ?? "",
        city: values.city ?? "",
        district: values.district ?? "",
        place: values.place ?? "",
        maxParticipants: values.maxParticipants ?? "",
        minParticipants: values.minParticipants ?? "",
        sourceUrl: values.sourceUrl ?? "",
      },
      new Date(),
    );
  } catch (error) {
    return errorToFormState(error, values);
  }

  revalidatePath("/");
  redirect(
    `/activities/${activityId}?notice=created&ym_goal=${YM_GOALS.createActivity}&ym_gid=${randomUUID()}`,
  );
}

export async function joinActivityAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const activityId = formString(formData, "activityId");
  const user = await requireCompleteActionUser(`/activities/${activityId}`);

  try {
    joinActivity(getDb(), user.id, activityId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/");
  redirect(
    `/activities/${encodeURIComponent(activityId)}?notice=joined&ym_goal=${YM_GOALS.joinActivity}&ym_gid=${randomUUID()}`,
  );
}

export async function leaveActivityAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const activityId = formString(formData, "activityId");
  const user = await requireCompleteActionUser(`/activities/${activityId}`);

  try {
    leaveActivity(getDb(), user.id, activityId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/");
  redirect(`/activities/${encodeURIComponent(activityId)}?notice=left`);
}

export async function cancelActivityAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const activityId = formString(formData, "activityId");
  const user = await requireCompleteActionUser(`/activities/${activityId}`);

  try {
    cancelActivity(getDb(), user.id, activityId, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath("/");
  redirect(`/activities/${encodeURIComponent(activityId)}?notice=cancelled`);
}

export async function markAttendanceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const activityId = formString(formData, "activityId");
  const attendedUserIds = formData
    .getAll("attendedUserIds")
    .filter((value): value is string => typeof value === "string");
  const user = await requireCompleteActionUser(`/activities/${activityId}`);

  let result: { total: number; attended: number };
  try {
    result = markAttendance(getDb(), user.id, activityId, attendedUserIds, new Date());
  } catch (error) {
    return errorToFormState(error);
  }

  revalidatePath(`/activities/${activityId}`);
  return {
    ok: true,
    message:
      result.total === 0
        ? "Других участников не было — отмечать некого."
        : `Отметки сохранены: пришло ${result.attended} из ${result.total}. Спасибо!`,
  };
}

export async function transferOrganizerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const activityId = formString(formData, "activityId");
  const newOrganizerId = formString(formData, "newOrganizerId");
  const values = { newOrganizerId };
  const user = await requireCompleteActionUser(`/activities/${activityId}`);

  try {
    transferOrganizerAndLeave(getDb(), user.id, activityId, newOrganizerId, new Date());
  } catch (error) {
    return errorToFormState(error, values);
  }

  revalidatePath("/");
  redirect(`/activities/${encodeURIComponent(activityId)}?notice=transferred`);
}
