import { expect } from "vitest";
import { createDb, type Db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { signUp } from "@/lib/auth/service";
import { updateProfile } from "@/lib/users/service";
import { DEFAULT_AVATAR_CONFIG, serializeAvatarConfig } from "@/lib/avatar";
import type { ActivityRawInput } from "@/lib/validation";
import { resetRateLimits } from "@/lib/rate-limit";

process.env.APP_TIMEZONE = "Europe/Moscow";

/** 25 декабря 2026, 15:00 по Москве. */
export const NOW = new Date("2026-12-25T12:00:00.000Z");
/** 27 декабря 2026, 19:00:01 по Москве — встреча из meetingRaw уже началась. */
export const AFTER_START = new Date("2026-12-27T16:00:01.000Z");

let userSequence = 0;

export function makeDb(): Db {
  resetRateLimits();
  return createDb(":memory:");
}

export async function makeUser(
  db: Db,
  options: {
    email?: string;
    password?: string;
    name?: string;
    admin?: boolean;
    now?: Date;
  } = {},
): Promise<string> {
  userSequence += 1;
  const email = options.email ?? `user${userSequence}@test.local`;
  const password = options.password ?? "password123";
  const now = options.now ?? NOW;
  const result = await signUp(db, { email, password }, now);
  updateProfile(
    db,
    result.userId,
    {
      displayName: options.name ?? `Пользователь ${userSequence}`,
      bio: "Люблю интересные встречи и новых людей.",
      avatarConfig: serializeAvatarConfig(DEFAULT_AVATAR_CONFIG),
    },
    now,
  );
  if (options.admin) {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(result.userId);
  }
  return result.userId;
}

export function expectAppError(
  fn: () => unknown,
  code: string,
  messagePart?: string,
): AppError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.code).toBe(code);
    if (messagePart) expect(appError.message).toContain(messagePart);
    return appError;
  }
  throw new Error(`Ожидалась ошибка AppError(${code})`);
}

export async function expectAppErrorAsync(
  fn: () => Promise<unknown>,
  code: string,
  messagePart?: string,
): Promise<AppError> {
  try {
    await fn();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.code).toBe(code);
    if (messagePart) expect(appError.message).toContain(messagePart);
    return appError;
  }
  throw new Error(`Ожидалась ошибка AppError(${code})`);
}

export function meetingRaw(overrides: Partial<ActivityRawInput> = {}): ActivityRawInput {
  return {
    kind: "meetup",
    title: "Настольные игры в субботу",
    description: "Играем в настолки для новичков, приходите знакомиться.",
    category: "board_games",
    date: "2026-12-27",
    time: "19:00",
    city: "Москва",
    place: "Кафе «Точка», ул. Примерная, 1",
    maxParticipants: "4",
    sourceUrl: "",
    ...overrides,
  };
}

export function eventRaw(overrides: Partial<ActivityRawInput> = {}): ActivityRawInput {
  return {
    kind: "event",
    title: "Выставка современного искусства",
    description: "Идём вместе на выставку, после обсудим увиденное за кофе.",
    category: "culture",
    date: "2026-12-28",
    time: "18:00",
    city: "Москва",
    place: "Новая Третьяковка, Крымский Вал, 10",
    maxParticipants: "",
    sourceUrl: "https://example.com/events/art",
    ...overrides,
  };
}
