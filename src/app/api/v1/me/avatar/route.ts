import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { removeCustomAvatar, saveCustomAvatar } from "@/lib/users/avatar-storage";
import { AppError } from "@/lib/errors";
import { apiError, requireApiUser } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Загрузка фото-аватара из мобильного приложения (multipart/form-data, поле avatar). */
export async function POST(request: Request) {
  try {
    const { user } = requireApiUser(request);
    const formData = await request.formData();
    const file = formData.get("avatar");
    if (!(file instanceof File) || file.size === 0) {
      throw new AppError("VALIDATION", "Выберите изображение для аватара.", {
        avatar: "Файл не выбран",
      });
    }
    const avatarImage = await saveCustomAvatar(getDb(), user.id, {
      bytes: Buffer.from(await file.arrayBuffer()),
      mimeType: file.type,
    });
    return NextResponse.json({ avatarImage });
  } catch (error) {
    return apiError(error);
  }
}

/** Удаление загруженного фото-аватара. */
export function DELETE(request: Request) {
  try {
    const { user } = requireApiUser(request);
    removeCustomAvatar(getDb(), user.id);
    return NextResponse.json({ avatarImage: null });
  } catch (error) {
    return apiError(error);
  }
}
