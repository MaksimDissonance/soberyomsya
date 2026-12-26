"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { deleteAccount, updateProfile } from "@/lib/users/service";
import { removeCustomAvatar, saveCustomAvatar } from "@/lib/users/avatar-storage";
import { getCurrentUser } from "@/lib/auth/current-user";
import { requireActionUser } from "@/lib/auth/action-guards";
import { clearSessionCookie, readSessionToken } from "@/lib/auth/cookies";
import { destroySessionByToken } from "@/lib/auth/service";
import { isAppError } from "@/lib/errors";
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

export async function uploadAvatarAction(
  formData: FormData,
): Promise<{ ok: boolean; avatarImage?: string | null; message?: string }> {
  const user = await requireActionUser("/me/edit");
  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Выберите изображение для аватара." };
  }
  try {
    const filename = await saveCustomAvatar(getDb(), user.id, {
      bytes: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
    });
    revalidatePath("/", "layout");
    return { ok: true, avatarImage: filename, message: "Фото обновлено." };
  } catch (error) {
    if (isAppError(error)) return { ok: false, message: error.message };
    console.error("Не удалось загрузить аватар:", error);
    return { ok: false, message: "Не удалось загрузить фото. Попробуйте ещё раз." };
  }
}

export async function removeAvatarAction(): Promise<{
  ok: boolean;
  avatarImage?: string | null;
  message?: string;
}> {
  const user = await requireActionUser("/me/edit");
  try {
    removeCustomAvatar(getDb(), user.id);
    revalidatePath("/", "layout");
    return { ok: true, avatarImage: null, message: "Фото удалено." };
  } catch (error) {
    if (isAppError(error)) return { ok: false, message: error.message };
    console.error("Не удалось удалить аватар:", error);
    return { ok: false, message: "Не удалось удалить фото. Попробуйте ещё раз." };
  }
}

export async function deleteAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const user = await requireActionUser("/me");
  const password = formString(formData, "password");
  if (formString(formData, "confirm") !== "on") {
    return {
      ok: false,
      message: "Подтвердите, что понимаете последствия удаления аккаунта.",
      fieldErrors: { confirm: "Поставьте отметку о согласии" },
    };
  }

  try {
    await deleteAccount(getDb(), user.id, password);
  } catch (error) {
    return errorToFormState(error);
  }

  const token = await readSessionToken();
  destroySessionByToken(getDb(), token);
  await clearSessionCookie();
  revalidatePath("/", "layout");
  redirect("/?notice=account-deleted");
}
