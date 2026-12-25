"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { requireCompleteActionUser } from "@/lib/auth/action-guards";
import { reportActivity, reportUser } from "@/lib/reports/service";
import { errorToFormState, formString, valuesFromFormData, type FormState } from "@/lib/forms";
import { safeNextPath } from "@/lib/next-path";

export async function reportActivityAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const activityId = formString(formData, "activityId");
  const next = safeNextPath(formData.get("next") ?? `/activities/${activityId}`);
  const values = valuesFromFormData(formData, ["reason", "comment"]);
  const user = await requireCompleteActionUser(next);

  try {
    reportActivity(
      getDb(),
      user.id,
      activityId,
      { reason: values.reason ?? "", comment: values.comment ?? "" },
      new Date(),
    );
  } catch (error) {
    return errorToFormState(error, values);
  }

  revalidatePath(`/activities/${activityId}`);
  return { ok: true, message: "Спасибо! Жалоба отправлена на проверку." };
}

export async function reportUserAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const targetUserId = formString(formData, "targetUserId");
  const next = safeNextPath(formData.get("next") ?? `/users/${targetUserId}`);
  const values = valuesFromFormData(formData, ["reason", "comment"]);
  const user = await requireCompleteActionUser(next);

  try {
    reportUser(
      getDb(),
      user.id,
      targetUserId,
      { reason: values.reason ?? "", comment: values.comment ?? "" },
      new Date(),
    );
  } catch (error) {
    return errorToFormState(error, values);
  }

  revalidatePath(`/users/${targetUserId}`);
  return { ok: true, message: "Спасибо! Жалоба отправлена на проверку." };
}
