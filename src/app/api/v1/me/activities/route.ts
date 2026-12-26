import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { listMyActivities } from "@/lib/activities/service";
import { apiError, requireApiUser } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Ближайшие и архивные активности текущего пользователя для приложения. */
export function GET(request: Request) {
  try {
    const { user } = requireApiUser(request);
    const data = listMyActivities(getDb(), user.id, new Date());
    return NextResponse.json(data);
  } catch (error) {
    return apiError(error);
  }
}
