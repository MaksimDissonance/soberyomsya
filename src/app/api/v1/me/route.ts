import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { updateProfile } from "@/lib/users/service";
import { DEFAULT_AVATAR_CONFIG, serializeAvatarConfig } from "@/lib/avatar";
import { apiError, readJsonBody, requireApiUser, stringField } from "@/lib/api/http";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  try {
    const { user } = requireApiUser(request);
    return NextResponse.json({ user });
  } catch (error) {
    return apiError(error);
  }
}

/** Обновление профиля из приложения: имя, био и (необязательно) конфигурация аватара. */
export async function PATCH(request: Request) {
  try {
    const { user } = requireApiUser(request);
    const body = await readJsonBody(request);
    const avatarConfig =
      stringField(body, "avatarConfig") ||
      user.avatarConfig ||
      serializeAvatarConfig(DEFAULT_AVATAR_CONFIG);
    const updated = updateProfile(
      getDb(),
      user.id,
      {
        displayName: stringField(body, "displayName"),
        bio: stringField(body, "bio"),
        avatarConfig,
      },
      new Date(),
    );
    return NextResponse.json({ user: updated });
  } catch (error) {
    return apiError(error);
  }
}
