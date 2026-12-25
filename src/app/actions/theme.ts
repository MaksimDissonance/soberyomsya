"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { THEME_COOKIE } from "@/lib/constants";
import { themeSchema } from "@/lib/validation";
import { validationError, type FormState } from "@/lib/forms";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Личная настройка оформления: сохраняется в cookie браузера и не влияет
 * на других пользователей. Доступна и гостям.
 */
export async function setThemePreferenceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const parsed = themeSchema.safeParse(formData.get("theme"));
  if (!parsed.success) {
    throw validationError({
      theme: parsed.error.issues[0]?.message ?? "Неизвестная тема",
    });
  }

  const cookieStore = await cookies();
  cookieStore.set(THEME_COOKIE, parsed.data, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });

  revalidatePath("/", "layout");
  return { ok: true, message: "Тема сохранена. Она применяется только в этом браузере." };
}
