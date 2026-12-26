"use server";

import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current-user";
import { sendMessage } from "@/lib/chat/service";
import { isAppError } from "@/lib/errors";
import type { SendMessageResult } from "@/lib/forms";
import { checkRateLimit } from "@/lib/rate-limit";

export async function sendMessageAction(input: {
  activityId: string;
  body: string;
}): Promise<SendMessageResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Войдите, чтобы продолжить." };
  }
  if (!user.displayName.trim()) {
    return { ok: false, code: "FORBIDDEN", message: "Сначала заполните профиль." };
  }

  const chatLimit = checkRateLimit(`chat:${user.id}`, 20, 30_000);
  if (!chatLimit.allowed) {
    return {
      ok: false,
      code: "RATE_LIMITED",
      message: "Слишком часто отправляете сообщения. Подождите пару секунд.",
    };
  }

  try {
    const message = sendMessage(
      getDb(),
      user.id,
      typeof input?.activityId === "string" ? input.activityId : "",
      typeof input?.body === "string" ? input.body : "",
      new Date(),
    );
    return { ok: true, message };
  } catch (error) {
    if (isAppError(error)) {
      return { ok: false, code: error.code, message: error.message };
    }
    console.error("Не удалось отправить сообщение:", error);
    return {
      ok: false,
      code: "INTERNAL",
      message: "Не удалось отправить сообщение. Попробуйте ещё раз.",
    };
  }
}
