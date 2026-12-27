import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import { LIMITS } from "@/lib/constants";
import type { CurrentUser } from "@/lib/types";
import { AppError } from "@/lib/errors";
import { validationError } from "@/lib/forms";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  zodFieldErrors,
} from "@/lib/validation";
import { hashPassword, verifyPassword } from "./password";
import { generateToken, hashToken } from "./tokens";
import { isAdminEmail } from "./admin-emails";
import { getActorById, toCurrentUser, type ActorRow } from "./actors";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit/service";

const DAY_MS = 24 * 60 * 60 * 1000;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    String((error as { code?: unknown }).code).startsWith("SQLITE_CONSTRAINT")
  );
}

export function createSession(
  db: Db,
  userId: string,
  now: Date = new Date(),
): { token: string; expiresAt: string } {
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + LIMITS.sessionDays * DAY_MS).toISOString();
  db.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(randomUUID(), userId, hashToken(token), expiresAt, now.toISOString());
  return { token, expiresAt };
}

export async function signUp(
  db: Db,
  raw: { email: string; password: string },
  now: Date = new Date(),
): Promise<{ userId: string; token: string; expiresAt: string }> {
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) throw validationError(zodFieldErrors(parsed.error));

  const { email, password } = parsed.data;
  const signUpLimit = checkRateLimit(`signup:${email}`, 10, 60 * 60_000, now.getTime());
  if (!signUpLimit.allowed) {
    throw new AppError("RATE_LIMITED", "Слишком много попыток регистрации. Попробуйте позже.");
  }
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    const message = "Этот email уже зарегистрирован";
    throw new AppError("CONFLICT", message, { email: message });
  }

  const passwordHash = await hashPassword(password);
  const userId = randomUUID();
  const role = isAdminEmail(email) ? "admin" : "user";
  try {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(userId, email, passwordHash, role, now.toISOString());
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const message = "Этот email уже зарегистрирован";
      throw new AppError("CONFLICT", message, { email: message });
    }
    throw error;
  }

  const session = createSession(db, userId, now);
  logAudit(db, {
    actorId: userId,
    actorEmail: email,
    action: "auth.register",
    targetType: "user",
    targetId: userId,
    summary: `Зарегистрирован аккаунт ${email}`,
    now,
  });
  return { userId, ...session };
}

export async function signIn(
  db: Db,
  raw: { email: string; password: string },
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: string; user: CurrentUser }> {
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) throw validationError(zodFieldErrors(parsed.error));

  const signInLimit = checkRateLimit(`signin:${parsed.data.email}`, 10, 10 * 60_000, now.getTime());
  if (!signInLimit.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      `Слишком много попыток входа. Попробуйте снова через ${Math.ceil(signInLimit.retryAfterSeconds / 60)} мин.`,
    );
  }

  const actor = db.prepare("SELECT * FROM users WHERE email = ?").get(parsed.data.email) as
    | ActorRow
    | undefined;
  if (!actor) throw new AppError("UNAUTHENTICATED", "Неверный email или пароль.");

  const passwordOk = await verifyPassword(parsed.data.password, actor.password_hash);
  if (!passwordOk) throw new AppError("UNAUTHENTICATED", "Неверный email или пароль.");
  if (actor.banned_at) {
    throw new AppError("FORBIDDEN", "Аккаунт заблокирован администратором.");
  }

  if (actor.role !== "admin" && isAdminEmail(actor.email)) {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(actor.id);
    actor.role = "admin";
  }

  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now.toISOString());
  const session = createSession(db, actor.id, now);
  logAudit(db, {
    actorId: actor.id,
    action: "auth.login",
    targetType: "user",
    targetId: actor.id,
    summary: `Вход в аккаунт ${actor.email}`,
    now,
  });
  return { ...session, user: toCurrentUser(actor) };
}

export function getSessionUser(
  db: Db,
  token: string | null | undefined,
  now: Date = new Date(),
): CurrentUser | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at AS session_expires_at, u.*
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(hashToken(token)) as (ActorRow & { session_id: string; session_expires_at: string }) | undefined;
  if (!row) return null;

  if (row.session_expires_at <= now.toISOString()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(row.session_id);
    return null;
  }
  if (row.banned_at) {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.id);
    return null;
  }
  return toCurrentUser(row);
}

export function destroySessionByToken(db: Db, token: string | null | undefined): void {
  if (!token) return;
  const tokenHash = hashToken(token);
  const session = db
    .prepare("SELECT user_id FROM sessions WHERE token_hash = ?")
    .get(tokenHash) as { user_id: string } | undefined;
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
  if (session) {
    logAudit(db, {
      actorId: session.user_id,
      action: "auth.logout",
      targetType: "user",
      targetId: session.user_id,
      summary: "Выход из аккаунта",
    });
  }
}

export function requestPasswordReset(
  db: Db,
  rawEmail: string,
  now: Date = new Date(),
): { token: string | null; user: CurrentUser | null } {
  const parsed = forgotPasswordSchema.safeParse({ email: rawEmail });
  if (!parsed.success) throw validationError(zodFieldErrors(parsed.error));

  const resetLimit = checkRateLimit(
    `forgot-password:${parsed.data.email}`,
    3,
    15 * 60_000,
    now.getTime(),
  );
  if (!resetLimit.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      "Слишком много запросов на сброс пароля. Попробуйте позже.",
    );
  }

  const actor = db.prepare("SELECT * FROM users WHERE email = ?").get(parsed.data.email) as
    | ActorRow
    | undefined;
  if (!actor || actor.banned_at) return { token: null, user: null };

  const token = generateToken();
  const expiresAt = new Date(now.getTime() + LIMITS.resetTokenMinutes * 60_000).toISOString();
  const apply = db.transaction(() => {
    db.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(actor.id);
    db.prepare(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(randomUUID(), actor.id, hashToken(token), expiresAt, now.toISOString());
  });
  apply();
  return { token, user: toCurrentUser(actor) };
}

export async function resetPassword(
  db: Db,
  raw: { token: string; password: string; confirmPassword: string },
  now: Date = new Date(),
): Promise<{ userId: string }> {
  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) throw validationError(zodFieldErrors(parsed.error));

  const invalidMessage = "Ссылка недействительна или устарела. Запросите новую.";
  const tokenRow = db
    .prepare("SELECT * FROM password_reset_tokens WHERE token_hash = ?")
    .get(hashToken(parsed.data.token)) as
    | { id: string; user_id: string; expires_at: string; used_at: string | null }
    | undefined;
  if (!tokenRow || tokenRow.used_at || tokenRow.expires_at <= now.toISOString()) {
    throw new AppError("VALIDATION", invalidMessage, { token: invalidMessage });
  }
  const actor = getActorById(db, tokenRow.user_id);
  if (!actor || actor.banned_at) {
    throw new AppError("VALIDATION", invalidMessage, { token: invalidMessage });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const apply = db.transaction(() => {
    const used = db
      .prepare("UPDATE password_reset_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL")
      .run(now.toISOString(), tokenRow.id);
    if (used.changes !== 1) {
      throw new AppError("VALIDATION", invalidMessage, { token: invalidMessage });
    }
    db.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(actor.id);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, actor.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(actor.id);
    logAudit(db, {
      actorId: actor.id,
      action: "auth.password_reset",
      targetType: "user",
      targetId: actor.id,
      summary: `Пароль изменён по ссылке сброса (${actor.email})`,
      now,
    });
  });
  apply();
  return { userId: actor.id };
}

export { isAdminEmail };
