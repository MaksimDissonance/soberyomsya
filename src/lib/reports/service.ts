import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { validationError } from "@/lib/forms";
import { getActorById, requireCompleteActor } from "@/lib/auth/actors";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit/service";
import { parseReportInput, type ReportRawInput } from "@/lib/validation";

function ensureReportRateLimit(actorId: string, now: Date): void {
  const limit = checkRateLimit(`report:${actorId}`, 20, 60 * 60_000, now.getTime());
  if (!limit.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      "Слишком много жалоб за короткое время. Попробуйте позже.",
    );
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    String((error as { code?: unknown }).code).startsWith("SQLITE_CONSTRAINT")
  );
}

export function reportActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  raw: ReportRawInput,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  const parsed = parseReportInput(raw);
  if (!parsed.ok) throw validationError(parsed.errors);
  ensureReportRateLimit(actor.id, now);

  const activity = db
    .prepare(
      `SELECT a.id, a.kind, a.organizer_id, a.hidden_at, u.banned_at AS organizer_banned_at
       FROM activities a JOIN users u ON u.id = a.organizer_id
       WHERE a.id = ?`,
    )
    .get(activityId) as
    | {
        id: string;
        kind: "meetup" | "event";
        organizer_id: string;
        hidden_at: string | null;
        organizer_banned_at: string | null;
      }
    | undefined;
  if (!activity || activity.hidden_at || activity.organizer_banned_at) {
    throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
  }
  if (activity.organizer_id === actor.id) {
    throw new AppError(
      "FORBIDDEN",
      activity.kind === "meetup"
        ? "Нельзя пожаловаться на свою встречу."
        : "Нельзя пожаловаться на своё событие.",
    );
  }

  try {
    db.prepare(
      `INSERT INTO reports (id, reporter_id, target_type, target_activity_id, reason, comment, status, created_at)
       VALUES (?, ?, 'activity', ?, ?, ?, 'new', ?)`,
    ).run(
      randomUUID(),
      actor.id,
      activity.id,
      parsed.data.reason,
      parsed.data.comment,
      now.toISOString(),
    );
    logAudit(db, {
      actorId: actor.id,
      action: "report.create",
      targetType: "activity",
      targetId: activity.id,
      summary: `${actor.display_name || actor.email} пожаловался(ась) на ${activity.kind === "meetup" ? "встречу" : "событие"}`,
      now,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new AppError("CONFLICT", "Вы уже отправляли жалобу на эту встречу или событие.");
    }
    throw error;
  }
}

export function reportUser(
  db: Db,
  actorId: string | null | undefined,
  targetUserId: string,
  raw: ReportRawInput,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  const parsed = parseReportInput(raw);
  if (!parsed.ok) throw validationError(parsed.errors);
  ensureReportRateLimit(actor.id, now);

  const target = getActorById(db, targetUserId);
  if (!target || target.banned_at) throw new AppError("NOT_FOUND", "Пользователь не найден.");
  if (target.id === actor.id) throw new AppError("FORBIDDEN", "Нельзя пожаловаться на себя.");

  try {
    db.prepare(
      `INSERT INTO reports (id, reporter_id, target_type, target_user_id, reason, comment, status, created_at)
       VALUES (?, ?, 'user', ?, ?, ?, 'new', ?)`,
    ).run(
      randomUUID(),
      actor.id,
      target.id,
      parsed.data.reason,
      parsed.data.comment,
      now.toISOString(),
    );
    logAudit(db, {
      actorId: actor.id,
      action: "report.create",
      targetType: "user",
      targetId: target.id,
      summary: `${actor.display_name || actor.email} пожаловался(ась) на пользователя ${target.display_name || target.email}`,
      now,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new AppError("CONFLICT", "Вы уже отправляли жалобу на этого пользователя.");
    }
    throw error;
  }
}
