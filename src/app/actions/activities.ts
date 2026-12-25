"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import {
  cancelActivity,
  createActivity,
  joinActivity,
  leaveActivity,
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
  "place",
  "maxParticipants",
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
        place: values.place ?? "",
        maxParticipants: values.maxParticipants ?? "",
        sourceUrl: values.sourceUrl ?? "",
      },
      new Date(),
    );
  } catch (error) {
    return errorToFormState(error, values);
  }

  revalidatePath("/");
  redirect(`/activities/${activityId}?notice=created`);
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
  redirect(`/activities/${encodeURIComponent(activityId)}?notice=joined`);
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
