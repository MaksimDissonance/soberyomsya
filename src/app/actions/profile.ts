"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { updateProfile } from "@/lib/users/service";
import { getCurrentUser } from "@/lib/auth/current-user";
import { errorToFormState, formString, valuesFromFormData, type FormState } from "@/lib/forms";
import { safeNextPath } from "@/lib/next-path";

export async function updateProfileAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const next = safeNextPath(formString(formData, "next"));
  const values = valuesFromFormData(formData, ["displayName", "bio", "avatarConfig"]);
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);

  try {
    updateProfile(
      getDb(),
      user.id,
      {
        displayName: values.displayName ?? "",
        bio: values.bio ?? "",
        avatarConfig: values.avatarConfig ?? "",
      },
      new Date(),
    );
  } catch (error) {
    return errorToFormState(error, values);
  }

  revalidatePath("/", "layout");
  redirect(next === "/" ? "/" : next);
}
