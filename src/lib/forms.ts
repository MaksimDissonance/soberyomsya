import { AppError, isAppError, type ErrorCode } from "./errors";
import type { ChatMessageView } from "./types";

export type SendMessageResult =
  | { ok: true; message: ChatMessageView }
  | { ok: false; code: ErrorCode | "INTERNAL"; message: string };

export type FormState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  /** Локальная ссылка сброса пароля: возвращается только вне production и только без SMTP. */
  devResetUrl?: string;
} | null;

export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function valuesFromFormData(formData: FormData, keys: readonly string[]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of keys) values[key] = formString(formData, key);
  return values;
}

export function errorToFormState(
  error: unknown,
  values?: Record<string, string>,
): Exclude<FormState, null> {
  if (isAppError(error)) {
    return {
      ok: false,
      message: error.message,
      fieldErrors: error.fieldErrors,
      values,
    };
  }
  console.error(error);
  return {
    ok: false,
    message: "Что-то пошло не так. Попробуйте ещё раз.",
    values,
  };
}

export function validationError(errors: Record<string, string>): AppError {
  return new AppError("VALIDATION", "Проверьте заполнение формы.", errors);
}
