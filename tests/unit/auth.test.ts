import { afterEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  createSession,
  destroySessionByToken,
  getSessionUser,
  requestPasswordReset,
  resetPassword,
  signIn,
  signUp,
} from "@/lib/auth/service";
import { getActorById } from "@/lib/auth/actors";
import { safeNextPath } from "@/lib/next-path";
import { makeDb, makeUser, NOW } from "./helpers";

const originalAdminEmails = process.env.ADMIN_EMAILS;

afterEach(() => {
  if (originalAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
  else process.env.ADMIN_EMAILS = originalAdminEmails;
});

function expectAppError(fn: () => unknown, code: string, messagePart?: string): AppError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.code).toBe(code);
    if (messagePart) expect(appError.message).toContain(messagePart);
    return appError;
  }
  throw new Error("Ожидалась ошибка AppError");
}

async function expectAppErrorAsync(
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
  throw new Error("Ожидалась ошибка AppError");
}

describe("пароли", () => {
  it("хеширует scrypt со случайной солью и проверяет пароль", async () => {
    const first = await hashPassword("password123");
    const second = await hashPassword("password123");
    expect(first).not.toBe(second);
    expect(first.startsWith("scrypt$")).toBe(true);
    expect(first).not.toContain("password123");
    expect(await verifyPassword("password123", first)).toBe(true);
    expect(await verifyPassword("password124", first)).toBe(false);
    expect(await verifyPassword("password123", "broken-hash")).toBe(false);
  });
});

describe("регистрация и вход", () => {
  it("регистрирует с нормализованным email, хешем пароля и сессией", async () => {
    const db = makeDb();
    const result = await signUp(db, { email: "  Anna@Test.Local ", password: "password123" }, NOW);
    const actor = getActorById(db, result.userId);
    expect(actor?.email).toBe("anna@test.local");
    expect(actor?.role).toBe("user");
    expect(actor?.display_name).toBe("");
    expect(actor?.password_hash).not.toContain("password123");
    expect(result.token.length).toBeGreaterThan(20);

    const sessionRow = db.prepare("SELECT token_hash FROM sessions").get() as { token_hash: string };
    expect(sessionRow.token_hash).not.toBe(result.token);
    expect(getSessionUser(db, result.token, NOW)?.email).toBe("anna@test.local");
    expect(getSessionUser(db, "wrong-token", NOW)).toBeNull();
  });

  it("не даёт зарегистрироваться с занятым email и отклоняет невалидные данные", async () => {
    const db = makeDb();
    await signUp(db, { email: "a@test.local", password: "password123" }, NOW);
    const duplicate = await expectAppErrorAsync(
      () => signUp(db, { email: "A@TEST.LOCAL", password: "password123" }, NOW),
      "CONFLICT",
      "уже зарегистрирован",
    );
    expect(duplicate.fieldErrors?.email).toBeTruthy();

    const invalid = await expectAppErrorAsync(
      () => signUp(db, { email: "not-an-email", password: "short" }, NOW),
      "VALIDATION",
    );
    expect(invalid.fieldErrors?.email).toBeTruthy();
    expect(invalid.fieldErrors?.password).toBeTruthy();
  });

  it("назначает админа по ADMIN_EMAILS при регистрации и входе", async () => {
    const db = makeDb();
    process.env.ADMIN_EMAILS = " Boss@Test.Local ";
    const result = await signUp(db, { email: "boss@test.local", password: "password123" }, NOW);
    expect(getActorById(db, result.userId)?.role).toBe("admin");

    process.env.ADMIN_EMAILS = "";
    const plain = await signUp(db, { email: "plain@test.local", password: "password123" }, NOW);
    expect(getActorById(db, plain.userId)?.role).toBe("user");
    process.env.ADMIN_EMAILS = "plain@test.local";
    const login = await signIn(db, { email: "plain@test.local", password: "password123" }, NOW);
    expect(login.user.role).toBe("admin");
    expect(getActorById(db, plain.userId)?.role).toBe("admin");
  });

  it("выдаёт общую ошибку при неверном email или пароле", async () => {
    const db = makeDb();
    await signUp(db, { email: "a@test.local", password: "password123" }, NOW);
    const wrongPassword = await expectAppErrorAsync(
      () => signIn(db, { email: "a@test.local", password: "wrong-password" }, NOW),
      "UNAUTHENTICATED",
      "Неверный email или пароль",
    );
    const unknownEmail = await expectAppErrorAsync(
      () => signIn(db, { email: "nobody@test.local", password: "password123" }, NOW),
      "UNAUTHENTICATED",
      "Неверный email или пароль",
    );
    expect(wrongPassword.message).toBe(unknownEmail.message);
    const ok = await signIn(db, { email: " A@Test.Local ", password: "password123" }, NOW);
    expect(ok.user.email).toBe("a@test.local");
  });

  it("не принимает истёкшие сессии и сессии забаненных пользователей", async () => {
    const db = makeDb();
    const userId = await makeUser(db);
    db.prepare("DELETE FROM sessions").run();
    const session = createSession(db, userId, NOW);
    const expiredNow = new Date(NOW.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(getSessionUser(db, session.token, expiredNow)).toBeNull();
    expect(db.prepare("SELECT COUNT(*) AS c FROM sessions").get()).toEqual({ c: 0 });

    const fresh = createSession(db, userId, NOW);
    db.prepare("UPDATE users SET banned_at = ? WHERE id = ?").run(NOW.toISOString(), userId);
    expect(getSessionUser(db, fresh.token, NOW)).toBeNull();
    expect(
      db.prepare("SELECT COUNT(*) AS c FROM sessions WHERE user_id = ?").get(userId),
    ).toEqual({ c: 0 });
  });

  it("удаляет сессию при выходе", async () => {
    const db = makeDb();
    const userId = await makeUser(db);
    const session = createSession(db, userId, NOW);
    destroySessionByToken(db, session.token);
    expect(getSessionUser(db, session.token, NOW)).toBeNull();
  });
});

describe("сброс пароля", () => {
  it("создаёт одноразовый токен на час и хранит только его хеш", async () => {
    const db = makeDb();
    const userId = await makeUser(db, { email: "reset@test.local", password: "oldpassword" });
    const requested = requestPasswordReset(db, "RESET@test.local", NOW);
    expect(requested.token).toBeTruthy();
    expect(requested.user?.id).toBe(userId);

    const row = db.prepare("SELECT * FROM password_reset_tokens").get() as {
      token_hash: string;
      expires_at: string;
      used_at: string | null;
    };
    expect(row.token_hash).not.toBe(requested.token);
    expect(row.expires_at).toBe("2026-12-25T13:00:00.000Z");
    expect(row.used_at).toBeNull();
  });

  it("меняет пароль, завершает все сессии и не принимает токен повторно", async () => {
    const db = makeDb();
    const userId = await makeUser(db, { email: "reset@test.local", password: "oldpassword" });
    const oldSession = createSession(db, userId, NOW);
    const { token } = requestPasswordReset(db, "reset@test.local", NOW);
    expect(token).toBeTruthy();

    await resetPassword(
      db,
      { token: token!, password: "newpassword", confirmPassword: "newpassword" },
      NOW,
    );
    expect(getSessionUser(db, oldSession.token, NOW)).toBeNull();
    await expectAppErrorAsync(
      () => signIn(db, { email: "reset@test.local", password: "oldpassword" }, NOW),
      "UNAUTHENTICATED",
    );
    const login = await signIn(db, { email: "reset@test.local", password: "newpassword" }, NOW);
    expect(login.user.id).toBe(userId);

    await expectAppErrorAsync(
      () => resetPassword(db, { token: token!, password: "anotherpass", confirmPassword: "anotherpass" }, NOW),
      "VALIDATION",
      "недействительна",
    );
  });

  it("отклоняет несовпадение паролей, истёкший и заменённый токены", async () => {
    const db = makeDb();
    await makeUser(db, { email: "reset@test.local", password: "oldpassword" });
    const first = requestPasswordReset(db, "reset@test.local", NOW);
    const second = requestPasswordReset(db, "reset@test.local", NOW);
    expect(second.token).not.toBe(first.token);

    const mismatch = await expectAppErrorAsync(
      () => resetPassword(db, { token: second.token!, password: "newpassword", confirmPassword: "different" }, NOW),
      "VALIDATION",
    );
    expect(mismatch.fieldErrors?.confirmPassword).toBeTruthy();

    await expectAppErrorAsync(
      () => resetPassword(db, { token: first.token!, password: "newpassword", confirmPassword: "newpassword" }, NOW),
      "VALIDATION",
    );

    const expiresAt = new Date(NOW.getTime() + 61 * 60 * 1000);
    await expectAppErrorAsync(
      () => resetPassword(db, { token: second.token!, password: "newpassword", confirmPassword: "newpassword" }, expiresAt),
      "VALIDATION",
      "недействительна",
    );
  });

  it("не создаёт токен для неизвестного или забаненного email", async () => {
    const db = makeDb();
    expect(requestPasswordReset(db, "nobody@test.local", NOW)).toEqual({ token: null, user: null });

    const userId = await makeUser(db, { email: "banned@test.local" });
    db.prepare("UPDATE users SET banned_at = ? WHERE id = ?").run(NOW.toISOString(), userId);
    expect(requestPasswordReset(db, "banned@test.local", NOW)).toEqual({ token: null, user: null });

    const invalid = expectAppError(() => requestPasswordReset(db, "bad-email", NOW), "VALIDATION");
    expect(invalid.fieldErrors?.email).toBeTruthy();
  });
});

describe("safeNextPath", () => {
  it("пропускает только внутренние пути", () => {
    expect(safeNextPath("/me")).toBe("/me");
    expect(safeNextPath("/activities/abc?x=1")).toBe("/activities/abc?x=1");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("javascript:alert(1)")).toBe("/");
    expect(safeNextPath("")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath("/login?next=/me")).toBe("/");
    expect(safeNextPath("/welcome?next=/me")).toBe("/");
    expect(safeNextPath("/reset-password?token=abc")).toBe("/");
    expect(safeNextPath("/activities/new")).toBe("/activities/new");
  });
});

