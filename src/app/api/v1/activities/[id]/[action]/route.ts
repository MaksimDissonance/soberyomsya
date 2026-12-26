import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  cancelActivity,
  getActivityDetails,
  joinActivity,
  leaveActivity,
} from "@/lib/activities/service";
import { AppError } from "@/lib/errors";
import { apiError, requireApiUser } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Действия участника из приложения: join, leave или cancel (для организатора). */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; action: string }> },
) {
  try {
    const { user } = requireApiUser(request);
    const { id, action } = await context.params;
    const db = getDb();
    const now = new Date();

    if (action === "join") joinActivity(db, user.id, id, now);
    else if (action === "leave") leaveActivity(db, user.id, id, now);
    else if (action === "cancel") cancelActivity(db, user.id, id, now);
    else throw new AppError("NOT_FOUND", "Неизвестное действие.");

    const details = getActivityDetails(db, id, user.id, now);
    return NextResponse.json({ activity: details });
  } catch (error) {
    return apiError(error);
  }
}
