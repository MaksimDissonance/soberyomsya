import { NextResponse } from "next/server";
import { AppError, isAppError, type ErrorCode } from "@/lib/errors";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/service";
import type { CurrentUser } from "@/lib/types";

const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
};

export function apiError(error: unknown): NextResponse {
  if (isAppError(error)) {
    return NextResponse.json(
      { error: error.message, code: error.code, fieldErrors: error.fieldErrors },
      { status: ERROR_STATUS[error.code] },
    );
  }
  console.error("API error:", error);
  return NextResponse.json(
    { error: "Внутренняя ошибка сервера. Попробуйте позже.", code: "INTERNAL" },
    { status: 500 },
  );
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new AppError("VALIDATION", "Ожидался JSON-объект.");
    }
    return body as Record<string, unknown>;
  } catch (error) {
    if (isAppError(error)) throw error;
    throw new AppError("VALIDATION", "Некорректный JSON в запросе.");
  }
}

export function stringField(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization")?.trim() ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  return token || null;
}

export function authenticateRequest(
  request: Request,
): { user: CurrentUser; token: string } | null {
  const token = bearerToken(request);
  if (!token) return null;
  const user = getSessionUser(getDb(), token, new Date());
  if (!user) return null;
  return { user, token };
}

export function requireApiUser(request: Request): { user: CurrentUser; token: string } {
  const session = authenticateRequest(request);
  if (!session) {
    throw new AppError("UNAUTHENTICATED", "Нужно войти в аккаунт.");
  }
  return session;
}
