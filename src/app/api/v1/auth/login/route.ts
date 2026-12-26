import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { signIn } from "@/lib/auth/service";
import { apiError, readJsonBody, stringField } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Вход из мобильного приложения: возвращает bearer-токен сессии. */
export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const result = await signIn(
      getDb(),
      { email: stringField(body, "email"), password: stringField(body, "password") },
      new Date(),
    );
    return NextResponse.json({
      token: result.token,
      expiresAt: result.expiresAt,
      user: result.user,
    });
  } catch (error) {
    return apiError(error);
  }
}
