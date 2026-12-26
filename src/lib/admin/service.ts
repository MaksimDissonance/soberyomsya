import type { Db } from "@/lib/db";
import type {
  ReportReason,
  ReportStatus,
  ReportTargetType,
  UserRole,
} from "@/lib/constants";
import type { AdminReportItem, AdminUserItem } from "@/lib/types";
import { AppError } from "@/lib/errors";
import { validationError } from "@/lib/forms";
import { getActorById, requireAdminActor } from "@/lib/auth/actors";
import { reportStatusSchema } from "@/lib/validation";

interface AdminReportRow {
  id: string;
  target_type: ReportTargetType;
  reason: ReportReason;
  comment: string;
  status: ReportStatus;
  created_at: string;
  reporter_id: string;
  reporter_name: string;
  reporter_email: string;
  a_id: string | null;
  a_kind: "meetup" | "event" | null;
  a_title: string | null;
  a_status: "active" | "cancelled" | null;
  a_starts_at: string | null;
  a_hidden_at: string | null;
  a_organizer_id: string | null;
  a_organizer_name: string | null;
  a_organizer_banned_at: string | null;
  tu_id: string | null;
  tu_display_name: string | null;
  tu_email: string | null;
  tu_banned_at: string | null;
}

export function listReportsForAdmin(
  db: Db,
  actorId: string | null | undefined,
  status: ReportStatus | "all" = "new",
): AdminReportItem[] {
  requireAdminActor(db, actorId);
  const rows = db
    .prepare(
      `SELECT r.id, r.target_type, r.reason, r.comment, r.status, r.created_at,
              reporter.id AS reporter_id, reporter.display_name AS reporter_name, reporter.email AS reporter_email,
              a.id AS a_id, a.kind AS a_kind, a.title AS a_title, a.status AS a_status,
              a.starts_at AS a_starts_at, a.hidden_at AS a_hidden_at,
              ao.id AS a_organizer_id, ao.display_name AS a_organizer_name, ao.banned_at AS a_organizer_banned_at,
              tu.id AS tu_id, tu.display_name AS tu_display_name, tu.email AS tu_email, tu.banned_at AS tu_banned_at
       FROM reports r
       JOIN users reporter ON reporter.id = r.reporter_id
       LEFT JOIN activities a ON a.id = r.target_activity_id
       LEFT JOIN users ao ON ao.id = a.organizer_id
       LEFT JOIN users tu ON tu.id = r.target_user_id
       WHERE (? = 'all' OR r.status = ?)
       ORDER BY r.created_at DESC, r.id DESC`,
    )
    .all(status, status) as AdminReportRow[];

  const items: AdminReportItem[] = [];
  for (const row of rows) {
    const base = {
      id: row.id,
      targetType: row.target_type,
      reason: row.reason,
      comment: row.comment,
      status: row.status,
      createdAt: row.created_at,
      reporter: {
        id: row.reporter_id,
        displayName: row.reporter_name,
        email: row.reporter_email,
      },
    } as const;

    if (
      row.target_type === "activity" &&
      row.a_id &&
      row.a_kind &&
      row.a_title &&
      row.a_status &&
      row.a_starts_at &&
      row.a_organizer_id &&
      row.a_organizer_name
    ) {
      items.push({
        ...base,
        target: {
          type: "activity",
          id: row.a_id,
          kind: row.a_kind,
          title: row.a_title,
          status: row.a_status,
          startsAt: row.a_starts_at,
          hiddenAt: row.a_hidden_at,
          organizerId: row.a_organizer_id,
          organizerName: row.a_organizer_name,
          organizerBannedAt: row.a_organizer_banned_at,
        },
      });
    } else if (row.target_type === "user" && row.tu_id && row.tu_display_name && row.tu_email) {
      items.push({
        ...base,
        target: {
          type: "user",
          id: row.tu_id,
          displayName: row.tu_display_name,
          email: row.tu_email,
          bannedAt: row.tu_banned_at,
        },
      });
    }
  }
  return items;
}

export function adminSetReportStatus(
  db: Db,
  actorId: string | null | undefined,
  reportId: string,
  rawStatus: string,
): ReportStatus {
  requireAdminActor(db, actorId);
  const parsed = reportStatusSchema.safeParse(rawStatus);
  if (!parsed.success) {
    throw validationError({
      status: parsed.error.issues[0]?.message ?? "Неизвестный статус жалобы",
    });
  }
  const existing = db.prepare("SELECT id FROM reports WHERE id = ?").get(reportId) as
    | { id: string }
    | undefined;
  if (!existing) throw new AppError("NOT_FOUND", "Жалоба не найдена.");
  db.prepare("UPDATE reports SET status = ? WHERE id = ?").run(parsed.data, reportId);
  return parsed.data;
}

export function adminHideActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
): void {
  requireAdminActor(db, actorId);
  const existing = db
    .prepare("SELECT id, hidden_at FROM activities WHERE id = ?")
    .get(activityId) as { id: string; hidden_at: string | null } | undefined;
  if (!existing) throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
  if (existing.hidden_at) return;

  const nowIso = now.toISOString();
  const apply = db.transaction(() => {
    db.prepare("UPDATE activities SET hidden_at = ? WHERE id = ?").run(nowIso, activityId);
    db.prepare(
      `UPDATE reports SET status = 'reviewed'
       WHERE target_type = 'activity' AND target_activity_id = ? AND status = 'new'`,
    ).run(activityId);
  });
  apply.immediate();
}

export function adminSetUserBanned(
  db: Db,
  actorId: string | null | undefined,
  targetUserId: string,
  banned: boolean,
  now: Date = new Date(),
): void {
  const admin = requireAdminActor(db, actorId);
  if (admin.id === targetUserId) {
    throw new AppError("FORBIDDEN", "Нельзя заблокировать самого себя.");
  }
  const target = getActorById(db, targetUserId);
  if (!target) throw new AppError("NOT_FOUND", "Пользователь не найден.");
  if (banned && target.role === "admin") {
    throw new AppError("FORBIDDEN", "Нельзя заблокировать администратора.");
  }

  const nowIso = now.toISOString();
  const apply = db.transaction(() => {
    if (banned) {
      if (!target.banned_at) {
        db.prepare("UPDATE users SET banned_at = ? WHERE id = ?").run(nowIso, target.id);
      }
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);
      db.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(target.id);
      db.prepare(
        `UPDATE reports SET status = 'reviewed'
         WHERE target_type = 'user' AND target_user_id = ? AND status = 'new'`,
      ).run(target.id);
    } else if (target.banned_at) {
      db.prepare("UPDATE users SET banned_at = NULL WHERE id = ?").run(target.id);
    }
  });
  apply.immediate();
}

export function listAdminUsers(
  db: Db,
  actorId: string | null | undefined,
): AdminUserItem[] {
  requireAdminActor(db, actorId);
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.avatar_config, u.avatar_image, u.role, u.banned_at,
              u.verified_organizer_at, u.created_at,
              (SELECT COUNT(*) FROM activities a WHERE a.organizer_id = u.id) AS activities_count,
              (SELECT COUNT(*) FROM reports r WHERE r.target_type = 'user' AND r.target_user_id = u.id) AS reports_against_count
       FROM users u
       ORDER BY (u.role = 'admin') DESC, u.created_at DESC`,
    )
    .all() as Array<{
    id: string;
    email: string;
    display_name: string;
    avatar_config: string | null;
    avatar_image: string | null;
    role: UserRole;
    banned_at: string | null;
    verified_organizer_at: string | null;
    created_at: string;
    activities_count: number;
    reports_against_count: number;
  }>;
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarConfig: row.avatar_config || null,
    avatarImage: row.avatar_image || null,
    role: row.role,
    bannedAt: row.banned_at,
    verifiedOrganizerAt: row.verified_organizer_at,
    createdAt: row.created_at,
    activitiesCount: row.activities_count,
    reportsAgainstCount: row.reports_against_count,
  }));
}

export function adminSetOrganizerVerified(
  db: Db,
  actorId: string | null | undefined,
  targetUserId: string,
  verified: boolean,
  now: Date = new Date(),
): void {
  requireAdminActor(db, actorId);
  const target = getActorById(db, targetUserId);
  if (!target) throw new AppError("NOT_FOUND", "Пользователь не найден.");
  if (target.banned_at && verified) {
    throw new AppError("CONFLICT", "Нельзя подтвердить организатора, пока пользователь забанен.");
  }
  db.prepare("UPDATE users SET verified_organizer_at = ? WHERE id = ?").run(
    verified ? now.toISOString() : null,
    target.id,
  );
}
