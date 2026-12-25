"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import {
  destroySessionByToken,
  requestPasswordReset,
  resetPassword,
  signIn,
  signUp,
} from "@/lib/auth/service";
import {
  clearSessionCookie,
  readSessionToken,
  setSessionCookie,
} from "@/lib/auth/cookies";
import { errorToFormState, formString, valuesFromFormData, type FormState } from "@/lib/forms";
import { safeNextPath } from "@/lib/next-path";
import {
  buildResetUrl,
  canShowLocalResetLink,
  isSmtpConfigured,
  sendPasswordResetEmail,
} from "@/lib/mail";

const RESET_MESSAGE =
  "Если аккаунт с таким email существует, мы отправили письмо со ссылкой для сброса пароля. Ссылка действует 1 час.";

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  void _prev;
  const values = valuesFromFormData(formData, ["email"]);
  const next = safeNextPath(formString(formData, "next"));
  const email = formString(formData, "email");
  const password = formString(formData, "password");

  let session: { token: string; expiresAt: string };
  try {
    session = await signUp(getDb(), { email, password }, new Date());
  } catch (error) {
    return errorToFormState(error, values);
  }
  await setSessionCookie(session.token, session.expiresAt);
  redirect(next !== "/" ? `/welcome?next=${encodeURIComponent(next)}` : "/welcome");
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  void _prev;
  const values = valuesFromFormData(formData, ["email"]);
  const next = safeNextPath(formString(formData, "next"));
  const email = formString(formData, "email");
  const password = formString(formData, "password");

  let result: Awaited<ReturnType<typeof signIn>>;
  try {
    result = await signIn(getDb(), { email, password }, new Date());
  } catch (error) {
    return errorToFormState(error, values);
  }
  await setSessionCookie(result.token, result.expiresAt);
  if (!result.user.displayName.trim()) {
    redirect(next !== "/" ? `/welcome?next=${encodeURIComponent(next)}` : "/welcome");
  }
  redirect(next);
}

export async function logoutAction(): Promise<void> {
  const token = await readSessionToken();
  destroySessionByToken(getDb(), token);
  await clearSessionCookie();
  redirect("/?notice=logged-out");
}

export async function requestPasswordResetAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const values = valuesFromFormData(formData, ["email"]);
  const email = formString(formData, "email");

  let reset: ReturnType<typeof requestPasswordReset>;
  try {
    reset = requestPasswordReset(getDb(), email, new Date());
  } catch (error) {
    return errorToFormState(error, values);
  }

  if (!reset.token || !reset.user) {
    return { ok: true, message: RESET_MESSAGE, values };
  }

  const resetUrl = buildResetUrl(reset.token);

  if (isSmtpConfigured()) {
    try {
      await sendPasswordResetEmail({
        to: reset.user.email,
        displayName: reset.user.displayName,
        resetUrl,
      });
    } catch (error) {
      console.error("Не удалось отправить письмо для сброса пароля:", error);
      return {
        ok: false,
        message: "Не удалось отправить письмо. Попробуйте ещё раз чуть позже.",
        values,
      };
    }
    return { ok: true, message: RESET_MESSAGE, values };
  }

  if (canShowLocalResetLink()) {
    console.info(`[Соберёмся] Локальная ссылка сброса пароля для ${reset.user.email}: ${resetUrl}`);
    return {
      ok: true,
      message:
        "SMTP не настроен, поэтому письмо не отправляется. Локальная ссылка для сброса — ниже, она действует 1 час.",
      devResetUrl: resetUrl,
      values,
    };
  }

  console.error(
    "[Соберёмся] Запрошен сброс пароля, но SMTP не настроен в production. Заполните SMTP_HOST, SMTP_FROM и остальные SMTP_*.",
  );
  return { ok: true, message: RESET_MESSAGE, values };
}

export async function resetPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  void _prev;
  const token = formString(formData, "token");
  const password = formString(formData, "password");
  const confirmPassword = formString(formData, "confirmPassword");
  const values = { token };

  try {
    await resetPassword(getDb(), { token, password, confirmPassword }, new Date());
  } catch (error) {
    return errorToFormState(error, values);
  }
  redirect("/login?reset=1");
}
