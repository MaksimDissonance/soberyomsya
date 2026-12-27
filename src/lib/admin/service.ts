import type { Db } from "@/lib/db";
import type {
  ReportReason,
  ReportStatus,
  ReportTargetType,
  UserRole,
} from "@/lib/constants";
import type {
  AdminActivityItem,
  AdminDashboardStats,
  AdminReportItem,
  AdminUserItem,
} from "@/lib/types";
import { AppError } from "@/lib/errors";
import { validationError } from "@/lib/forms";
import { getActorById, requireAdminActor } from "@/lib/auth/actors";
import { reportStatusSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit/service";
import { REPORT_STATUS_LABELS } from "@/lib/constants";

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
  now: Date = new Date(),
): ReportStatus {
  const admin = requireAdminActor(db, actorId);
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
  logAudit(db, {
    actorId: admin.id,
    action: "admin.report_status",
    targetType: "report",
    targetId: reportId,
    summary: `Жалоба #${reportId.slice(0, 8)}: статус «${REPORT_STATUS_LABELS[parsed.data]}»`,
    now,
  });
  return parsed.data;
}

export function adminHideActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
): void {
  const admin = requireAdminActor(db, actorId);
  const existing = db
    .prepare("SELECT id, title, hidden_at FROM activities WHERE id = ?")
    .get(activityId) as { id: string; title: string; hidden_at: string | null } | undefined;
  if (!existing) throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
  if (existing.hidden_at) return;

  const nowIso = now.toISOString();
  const apply = db.transaction(() => {
    db.prepare("UPDATE activities SET hidden_at = ? WHERE id = ?").run(nowIso, activityId);
    db.prepare(
      `UPDATE reports SET status = 'reviewed'
       WHERE target_type = 'activity' AND target_activity_id = ? AND status = 'new'`,
    ).run(activityId);
    logAudit(db, {
      actorId: admin.id,
      action: "admin.activity_hide",
      targetType: "activity",
      targetId: activityId,
      summary: `Скрыта из афиши активность «${existing.title}»`,
      now,
    });
  });
  apply.immediate();
}

export function adminUnhideActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
): void {
  const admin = requireAdminActor(db, actorId);
  const existing = db
    .prepare("SELECT id, title, hidden_at FROM activities WHERE id = ?")
    .get(activityId) as { id: string; title: string; hidden_at: string | null } | undefined;
  if (!existing) throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
  if (!existing.hidden_at) return;
  db.prepare("UPDATE activities SET hidden_at = NULL WHERE id = ?").run(activityId);
  logAudit(db, {
    actorId: admin.id,
    action: "admin.activity_unhide",
    targetType: "activity",
    targetId: activityId,
    summary: `Возвращена в афишу активность «${existing.title}»`,
    now,
  });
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
  const wasBanned = Boolean(target.banned_at);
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
      if (!wasBanned) {
        logAudit(db, {
          actorId: admin.id,
          action: "admin.user_ban",
          targetType: "user",
          targetId: target.id,
          summary: `Заблокирован пользователь ${target.display_name || target.email} (${target.email})`,
          now,
        });
      }
    } else if (target.banned_at) {
      db.prepare("UPDATE users SET banned_at = NULL WHERE id = ?").run(target.id);
      logAudit(db, {
        actorId: admin.id,
        action: "admin.user_unban",
        targetType: "user",
        targetId: target.id,
        summary: `Разблокирован пользователь ${target.display_name || target.email} (${target.email})`,
        now,
      });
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
  const admin = requireAdminActor(db, actorId);
  const target = getActorById(db, targetUserId);
  if (!target) throw new AppError("NOT_FOUND", "Пользователь не найден.");
  if (target.banned_at && verified) {
    throw new AppError("CONFLICT", "Нельзя подтвердить организатора, пока пользователь забанен.");
  }
  db.prepare("UPDATE users SET verified_organizer_at = ? WHERE id = ?").run(
    verified ? now.toISOString() : null,
    target.id,
  );
  logAudit(db, {
    actorId: admin.id,
    action: verified ? "admin.verify_organizer" : "admin.unverify_organizer",
    targetType: "user",
    targetId: target.id,
    summary: `${verified ? "Подтверждён" : "Снята проверка"} организатор ${target.display_name || target.email}`,
    now,
  });
}

export function adminRevokeUserSessions(
  db: Db,
  actorId: string | null | undefined,
  targetUserId: string,
  now: Date = new Date(),
): number {
  const admin = requireAdminActor(db, actorId);
  const target = getActorById(db, targetUserId);
  if (!target) throw new AppError("NOT_FOUND", "Пользователь не найден.");
  const apply = db.transaction(() => {
    const result = db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);
    db.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(target.id);
    logAudit(db, {
      actorId: admin.id,
      action: "admin.sessions_revoke",
      targetType: "user",
      targetId: target.id,
      summary: `Завершены все сессии пользователя ${target.display_name || target.email} (${result.changes})`,
      now,
    });
    return result.changes;
  });
  return apply.immediate();
}

export function adminSetChatClosed(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  closed: boolean,
  now: Date = new Date(),
): void {
  const admin = requireAdminActor(db, actorId);
  const existing = db
    .prepare("SELECT id, title, chat_closed_at FROM activities WHERE id = ?")
    .get(activityId) as
    | { id: string; title: string; chat_closed_at: string | null }
    | undefined;
  if (!existing) throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
  if (closed && existing.chat_closed_at) return;
  if (!closed && !existing.chat_closed_at) return;
  const nowIso = now.toISOString();
  const apply = db.transaction(() => {
    db.prepare("UPDATE activities SET chat_closed_at = ?, chat_closed_by = ? WHERE id = ?").run(
      closed ? nowIso : null,
      closed ? admin.id : null,
      activityId,
    );
    logAudit(db, {
      actorId: admin.id,
      action: closed ? "admin.chat_close" : "admin.chat_open",
      targetType: "activity",
      targetId: activityId,
      summary: `${closed ? "Закрыт чат" : "Открыт чат"} в «${existing.title}»`,
      now,
    });
  });
  apply.immediate();
}

function mapAdminActivityRow(row: AdminActivityRow): AdminActivityItem {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    category: row.category,
    startsAt: row.starts_at,
    city: row.city,
    place: row.place,
    status: row.status,
    hiddenAt: row.hidden_at,
    chatClosedAt: row.chat_closed_at,
    createdAt: row.created_at,
    organizer: {
      id: row.organizer_id,
      displayName: row.organizer_name,
      email: row.organizer_email,
      bannedAt: row.organizer_banned_at,
    },
    participantsCount: row.participants_count,
    messagesCount: row.messages_count,
    lastMessageAt: row.last_message_at,
  };
}

interface AdminActivityRow {
  id: string;
  kind: "meetup" | "event";
  title: string;
  category: AdminActivityItem["category"];
  starts_at: string;
  city: string;
  place: string;
  status: "active" | "cancelled";
  hidden_at: string | null;
  chat_closed_at: string | null;
  created_at: string;
  organizer_id: string;
  organizer_name: string;
  organizer_email: string;
  organizer_banned_at: string | null;
  participants_count: number;
  messages_count: number;
  last_message_at: string | null;
}

const ADMIN_ACTIVITY_SELECT = `
  SELECT a.id, a.kind, a.title, a.category, a.starts_at, a.city, a.place, a.status,
         a.hidden_at, a.chat_closed_at, a.created_at,
         u.id AS organizer_id, u.display_name AS organizer_name, u.email AS organizer_email,
         u.banned_at AS organizer_banned_at,
         (SELECT COUNT(*) FROM participants p WHERE p.activity_id = a.id) AS participants_count,
         (SELECT COUNT(*) FROM messages m WHERE m.activity_id = a.id) AS messages_count,
         (SELECT MAX(m.created_at) FROM messages m WHERE m.activity_id = a.id) AS last_message_at
  FROM activities a
  JOIN users u ON u.id = a.organizer_id
`;

export function listAdminActivities(
  db: Db,
  actorId: string | null | undefined,
  query?: string | null,
): AdminActivityItem[] {
  requireAdminActor(db, actorId);
  const search = query?.trim();
  if (search) {
    const like = `%${search}%`;
    const rows = db
      .prepare(
        `${ADMIN_ACTIVITY_SELECT}
         WHERE a.title LIKE ? OR u.display_name LIKE ? OR u.email LIKE ?
         ORDER BY COALESCE(last_message_at, a.created_at) DESC, a.starts_at DESC`,
      )
      .all(like, like, like) as AdminActivityRow[];
    return rows.map(mapAdminActivityRow);
  }
  const rows = db
    .prepare(
      `${ADMIN_ACTIVITY_SELECT}
       ORDER BY COALESCE(last_message_at, a.created_at) DESC, a.starts_at DESC`,
    )
    .all() as AdminActivityRow[];
  return rows.map(mapAdminActivityRow);
}

export function getAdminActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
): AdminActivityItem | null {
  requireAdminActor(db, actorId);
  const row = db.prepare(`${ADMIN_ACTIVITY_SELECT} WHERE a.id = ?`).get(activityId) as
    | AdminActivityRow
    | undefined;
  return row ? mapAdminActivityRow(row) : null;
}

export function getAdminDashboardStats(
  db: Db,
  actorId: string | null | undefined,
  now: Date = new Date(),
): AdminDashboardStats {
  requireAdminActor(db, actorId);
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const nowIso = now.toISOString();
  const count = (sql: string, ...params: unknown[]): number => {
    const row = db.prepare(sql).get(...params) as { count: number };
    return row.count;
  };
  return {
    usersCount: count("SELECT COUNT(*) AS count FROM users"),
    newUsers7d: count("SELECT COUNT(*) AS count FROM users WHERE created_at >= ?", since),
    upcomingActivities: count(
      "SELECT COUNT(*) AS count FROM activities WHERE status = 'active' AND hidden_at IS NULL AND starts_at > ?",
      nowIso,
    ),
    hiddenActivities: count(
      "SELECT COUNT(*) AS count FROM activities WHERE hidden_at IS NOT NULL",
    ),
    openReports: count("SELECT COUNT(*) AS count FROM reports WHERE status = 'new'"),
    totalMessages: count("SELECT COUNT(*) AS count FROM messages"),
    closedChats: count(
      "SELECT COUNT(*) AS count FROM activities WHERE chat_closed_at IS NOT NULL",
    ),
    closedReports: count(
      "SELECT COUNT(*) AS count FROM reports WHERE status IN ('reviewed', 'dismissed')",
    ),
  };
}
