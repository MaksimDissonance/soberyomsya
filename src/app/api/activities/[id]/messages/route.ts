import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { readSessionToken } from "@/lib/auth/cookies";
import { getSessionUser } from "@/lib/auth/service";
import { listMessagesAfter } from "@/lib/chat/service";
import { isAppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await context.params;
  const db = getDb();
  const token = await readSessionToken();
  const user = getSessionUser(db, token, new Date());
  if (!user) {
    return NextResponse.json(
      { error: "UNAUTHENTICATED", message: "Войдите, чтобы продолжить." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const afterParam = new URL(request.url).searchParams.get("after") ?? "0";
  const afterId = Number(afterParam);

  try {
    const result = listMessagesAfter(db, user.id, id, afterId, new Date());
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (isAppError(error)) {
      const status =
        error.code === "UNAUTHENTICATED"
          ? 401
          : error.code === "FORBIDDEN"
            ? 403
            : error.code === "NOT_FOUND"
              ? 404
              : 400;
      return NextResponse.json(
        { error: error.code, message: error.message },
        { status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("Ошибка чата:", error);
    return NextResponse.json(
      { error: "INTERNAL", message: "Не удалось загрузить сообщения." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
