import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { Db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireActiveActor } from "@/lib/auth/actors";
import { checkRateLimit } from "@/lib/rate-limit";

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const AVATAR_SIZE = 512;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const AVATAR_FILENAME_RE = /^[a-z0-9][a-z0-9-]{0,79}\.webp$/;

/** Папка с загруженными аватарами: вне public, раздаётся через API с проверкой имени. */
export function getAvatarUploadDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  const base = configured ? path.resolve(configured) : path.resolve("data", "uploads");
  return path.join(base, "avatars");
}

export function isSafeAvatarFilename(filename: string): boolean {
  return AVATAR_FILENAME_RE.test(filename);
}

export function avatarFilePath(filename: string): string {
  if (!isSafeAvatarFilename(filename)) {
    throw new AppError("NOT_FOUND", "Файл не найден.");
  }
  return path.join(getAvatarUploadDir(), filename);
}

function ensureAvatarDir(): void {
  fs.mkdirSync(getAvatarUploadDir(), { recursive: true });
}

export function deleteAvatarFile(filename: string | null | undefined): void {
  if (!filename || !isSafeAvatarFilename(filename)) return;
  try {
    fs.unlinkSync(avatarFilePath(filename));
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (code !== "ENOENT") console.error("Не удалось удалить файл аватара:", error);
  }
}

async function renderAvatar(bytes: Buffer): Promise<Buffer> {
  try {
    return await sharp(bytes, { failOn: "error", limitInputPixels: 40_000_000 })
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "attention" })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
  } catch {
    throw new AppError(
      "VALIDATION",
      "Не удалось прочитать изображение. Загрузите JPG, PNG или WebP до 5 МБ.",
      { avatar: "Файл повреждён или это не изображение" },
    );
  }
}

/** Проверяет и сохраняет фото как квадрат 512×512 WebP без EXIF, затем обновляет профиль. */
export async function saveCustomAvatar(
  db: Db,
  actorId: string | null | undefined,
  input: { bytes: Buffer; mimeType: string },
): Promise<string> {
  const actor = requireActiveActor(db, actorId);
  const limit = checkRateLimit(`avatar:${actor.id}`, 15, 10 * 60_000);
  if (!limit.allowed) {
    throw new AppError("RATE_LIMITED", "Слишком много загрузок фото. Попробуйте через несколько минут.");
  }
  if (!ALLOWED_MIME_TYPES.has(input.mimeType.toLowerCase())) {
    throw new AppError("VALIDATION", "Можно загрузить только JPG, PNG или WebP.", {
      avatar: "Неподдерживаемый формат изображения",
    });
  }
  if (input.bytes.length === 0) {
    throw new AppError("VALIDATION", "Файл пустой. Выберите изображение.", {
      avatar: "Пустой файл",
    });
  }
  if (input.bytes.length > MAX_AVATAR_BYTES) {
    throw new AppError("VALIDATION", "Фото слишком большое. Максимум 5 МБ.", {
      avatar: "Максимальный размер — 5 МБ",
    });
  }

  const processed = await renderAvatar(input.bytes);
  const filename = `${randomUUID()}.webp`;
  ensureAvatarDir();
  fs.writeFileSync(path.join(getAvatarUploadDir(), filename), processed);

  const previous = actor.avatar_image ?? null;
  db.prepare("UPDATE users SET avatar_image = ? WHERE id = ?").run(filename, actor.id);
  if (previous && previous !== filename) deleteAvatarFile(previous);
  return filename;
}

/** Удаляет загруженное фото; профиль возвращается к иллюстрированному аватару. */
export function removeCustomAvatar(db: Db, actorId: string | null | undefined): void {
  const actor = requireActiveActor(db, actorId);
  const previous = actor.avatar_image ?? null;
  db.prepare("UPDATE users SET avatar_image = NULL WHERE id = ?").run(actor.id);
  if (previous) deleteAvatarFile(previous);
}

/** Копирует заранее подготовленный демо-аватар в хранилище и привязывает к пользователю. */
export function installDemoAvatar(db: Db, userId: string, key: string, bytes: Buffer): string {
  const safeKey = key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "user";
  const hash = createHash("sha1").update(bytes).digest("hex").slice(0, 10);
  const filename = `demo-${safeKey}-${hash}.webp`;
  ensureAvatarDir();
  fs.writeFileSync(path.join(getAvatarUploadDir(), filename), bytes);
  db.prepare("UPDATE users SET avatar_image = ? WHERE id = ?").run(filename, userId);
  return filename;
}

/** Удаляет старые демо-файлы из хранилища перед повторным seed. */
export function clearDemoAvatarFiles(): void {
  const dir = getAvatarUploadDir();
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir)) {
    if (/^demo-[a-z0-9-]+-[a-f0-9]{10}\.webp$/.test(entry)) {
      deleteAvatarFile(entry);
    }
  }
}
