import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getActivityDetails } from "@/lib/activities/service";
import { authenticateRequest } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Публичные детали встречи или события для мобильного приложения. */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    const viewerId = authenticateRequest(request)?.user.id ?? null;
    const details = getActivityDetails(getDb(), id, viewerId, new Date());
    if (!details) {
      return NextResponse.json({ error: "Встреча или событие не найдены." }, { status: 404 });
    }
    return NextResponse.json(details, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/v1/activities/[id] failed:", error);
    return NextResponse.json({ error: "Не удалось загрузить встречу." }, { status: 500 });
  }
}
