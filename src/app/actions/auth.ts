"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { YM_GOALS } from "@/lib/analytics";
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
import { DEMO_PASSWORD, getDemoAccount } from "@/lib/demo";

const RESET_MESSAGE =
  "Если аккаунт с таким email существует, мы отправили письмо со ссылкой для сброса пароля. Ссылка действует 1 час.";

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  void _prev;
  const values = valuesFromFormData(formData, ["email"]);
  const next = safeNextPath(formString(formData, "next"));
  const email = formString(formData, "email");
  const password = formString(formData, "password");
  const ageConfirmed = formString(formData, "ageConfirmed") === "on";
  const termsAccepted = formString(formData, "termsAccepted") === "on";
  if (!ageConfirmed || !termsAccepted) {
    const fieldErrors: Record<string, string> = {};
    if (!ageConfirmed) fieldErrors.ageConfirmed = "Подтвердите, что вам исполнилось 14 лет";
    if (!termsAccepted) {
      fieldErrors.termsAccepted = "Нужно принять соглашение, политику и правила встреч";
    }
    return {
      ok: false,
      message: "Поставьте обе отметки, чтобы создать аккаунт.",
      fieldErrors,
      values,
    };
  }

  let session: { token: string; expiresAt: string };
  try {
    session = await signUp(getDb(), { email, password }, new Date());
  } catch (error) {
    return errorToFormState(error, values);
  }
  await setSessionCookie(session.token, session.expiresAt);
  const tracking = `ym_goal=${YM_GOALS.registration}&ym_gid=${randomUUID()}`;
  redirect(
    next !== "/"
      ? `/welcome?next=${encodeURIComponent(next)}&${tracking}`
      : `/welcome?${tracking}`,
  );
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

/** Быстрый вход под демо-аккаунтом. Работает только в dev-режиме. */
export async function demoSignInAction(formData: FormData): Promise<void> {
  if (process.env.NODE_ENV === "production") redirect("/login");
  const account = getDemoAccount(formString(formData, "demoKey"));
  if (!account) redirect("/login?demo=missing");

  let result: Awaited<ReturnType<typeof signIn>>;
  try {
    result = await signIn(
      getDb(),
      { email: account.email, password: DEMO_PASSWORD },
      new Date(),
    );
  } catch {
    redirect("/login?demo=missing");
  }
  await setSessionCookie(result.token, result.expiresAt);
  redirect(account.key === "admin" ? "/admin/reports" : "/");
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
