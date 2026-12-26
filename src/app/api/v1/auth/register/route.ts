import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { signUp } from "@/lib/auth/service";
import { getActorById, toCurrentUser } from "@/lib/auth/actors";
import { AppError } from "@/lib/errors";
import { apiError, readJsonBody, stringField } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Регистрация из мобильного приложения: возвращает bearer-токен сессии. */
export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const ageConfirmed = body.ageConfirmed === true || body.ageConfirmed === "on";
    const termsAccepted = body.termsAccepted === true || body.termsAccepted === "on";
    if (!ageConfirmed || !termsAccepted) {
      const fieldErrors: Record<string, string> = {};
      if (!ageConfirmed) fieldErrors.ageConfirmed = "Подтвердите, что вам исполнилось 14 лет";
      if (!termsAccepted) {
        fieldErrors.termsAccepted = "Нужно принять соглашение, политику и правила встреч";
      }
      throw new AppError("VALIDATION", "Поставьте обе отметки, чтобы создать аккаунт.", fieldErrors);
    }

    const db = getDb();
    const result = await signUp(
      db,
      { email: stringField(body, "email"), password: stringField(body, "password") },
      new Date(),
    );
    const actor = getActorById(db, result.userId);
    if (!actor) throw new AppError("NOT_FOUND", "Пользователь не найден.");
    return NextResponse.json(
      {
        token: result.token,
        expiresAt: result.expiresAt,
        user: toCurrentUser(actor),
      },
      { status: 201 },
    );
  } catch (error) {
    return apiError(error);
  }
}
