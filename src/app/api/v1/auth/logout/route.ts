import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { destroySessionByToken } from "@/lib/auth/service";
import { apiError, bearerToken } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Выход из мобильного приложения: отзывает текущий bearer-токен. */
export async function POST(request: Request) {
  try {
    const token = bearerToken(request);
    if (token) destroySessionByToken(getDb(), token);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
