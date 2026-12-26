import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  avatarFilePath,
  getAvatarUploadDir,
  MAX_AVATAR_BYTES,
  removeCustomAvatar,
  saveCustomAvatar,
} from "@/lib/users/avatar-storage";
import { deleteAccount, getPublicProfile } from "@/lib/users/service";
import { getActorById } from "@/lib/auth/actors";
import { resetRateLimits } from "@/lib/rate-limit";
import { expectAppErrorAsync, makeDb, makeUser, NOW } from "./helpers";

const ORIGINAL_UPLOAD_DIR = process.env.UPLOAD_DIR;
let tempDir = "";

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "soberyomsya-avatar-"));
  process.env.UPLOAD_DIR = tempDir;
  resetRateLimits();
});

afterEach(() => {
  if (ORIGINAL_UPLOAD_DIR === undefined) delete process.env.UPLOAD_DIR;
  else process.env.UPLOAD_DIR = ORIGINAL_UPLOAD_DIR;
  fs.rmSync(tempDir, { recursive: true, force: true });
});

async function imageBuffer(color: string): Promise<Buffer> {
  return sharp({
    create: { width: 240, height: 180, channels: 3, background: color },
  })
    .png()
    .toBuffer();
}

describe("загрузка фото-аватара", () => {
  it("сжимает фото в квадрат 512×512 WebP, сохраняет имя в БД и удаляет старый файл", async () => {
    const db = makeDb();
    const userId = await makeUser(db, { name: "Аня Фото" });

    const first = await saveCustomAvatar(db, userId, {
      bytes: await imageBuffer("#2563eb"),
      mimeType: "image/png",
    });
    expect(first).toMatch(/^[a-f0-9-]+\.webp$/);
    expect(getActorById(db, userId)?.avatar_image).toBe(first);
    expect(getPublicProfile(db, userId, null, NOW)?.avatarImage).toBe(first);

    const metadata = await sharp(fs.readFileSync(avatarFilePath(first))).metadata();
    expect(metadata.width).toBe(512);
    expect(metadata.height).toBe(512);
    expect(metadata.format).toBe("webp");
    expect(metadata.exif).toBeUndefined();

    const second = await saveCustomAvatar(db, userId, {
      bytes: await imageBuffer("#f97316"),
      mimeType: "image/png",
    });
    expect(second).not.toBe(first);
    expect(fs.existsSync(avatarFilePath(first))).toBe(false);
    expect(fs.existsSync(avatarFilePath(second))).toBe(true);

    removeCustomAvatar(db, userId);
    expect(getActorById(db, userId)?.avatar_image).toBeNull();
    expect(fs.existsSync(avatarFilePath(second))).toBe(false);
  });

  it("отклоняет пустой, слишком большой и повреждённый файлы и не-изображения", async () => {
    const db = makeDb();
    const userId = await makeUser(db);

    await expectAppErrorAsync(
      () => saveCustomAvatar(db, userId, { bytes: Buffer.alloc(0), mimeType: "image/png" }),
      "VALIDATION",
    );
    await expectAppErrorAsync(
      () =>
        saveCustomAvatar(db, userId, {
          bytes: Buffer.alloc(MAX_AVATAR_BYTES + 1),
          mimeType: "image/png",
        }),
      "VALIDATION",
    );
    await expectAppErrorAsync(
      () =>
        saveCustomAvatar(db, userId, {
          bytes: Buffer.from("not an image"),
          mimeType: "image/jpeg",
        }),
      "VALIDATION",
    );
    await expectAppErrorAsync(
      () =>
        saveCustomAvatar(db, userId, {
          bytes: Buffer.from("<svg></svg>"),
          mimeType: "image/svg+xml",
        }),
      "VALIDATION",
    );
    expect(getActorById(db, userId)?.avatar_image).toBeNull();
    expect(fs.existsSync(getAvatarUploadDir())).toBe(false);
  });

  it("удаляет файл аватара вместе с аккаунтом", async () => {
    const db = makeDb();
    const userId = await makeUser(db, { password: "secret123" });
    const filename = await saveCustomAvatar(db, userId, {
      bytes: await imageBuffer("#22c55e"),
      mimeType: "image/png",
    });
    expect(fs.existsSync(avatarFilePath(filename))).toBe(true);

    await deleteAccount(db, userId, "secret123");
    expect(getActorById(db, userId)).toBeUndefined();
  });
});
