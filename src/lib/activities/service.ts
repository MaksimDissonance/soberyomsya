import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import {
  DEFAULT_CITY,
  LIMITS,
  type ActivityKind,
  type Category,
} from "@/lib/constants";
import type {
  ActivityCardData,
  ActivityDetails,
  ActivityEffectiveStatus,
  ActivityFilters,
  ActivityParticipant,
  CatalogResult,
  MyActivitiesResult,
  OrganizerStats,
} from "@/lib/types";
import { AppError } from "@/lib/errors";
import { validationError } from "@/lib/forms";
import {
  getActorById,
  requireCompleteActor,
  toPublicUser,
  type PublicUserRow,
} from "@/lib/auth/actors";
import { parseActivityInput, type ActivityRawInput } from "@/lib/validation";
import {
  getAppTimezone,
  localDateRangeToUtc,
  todayInAppTimezone,
  weekendRangeUtc,
} from "@/lib/time";
import {
  getViewerBlockedIds,
  hasBlockWithAnyParticipant,
  hasBlockedUserDirectly,
} from "@/lib/social/blocks";
import { insertNotification } from "@/lib/notifications/service";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit/service";
import { getActivityAvailability } from "./availability";

export const MAX_ACTIVE_ACTIVITIES_PER_USER = 10;

export interface ActivityRow {
  id: string;
  kind: ActivityKind;
  title: string;
  description: string;
  category: Category;
  starts_at: string;
  city: string;
  district: string;
  place: string;
  source_url: string | null;
  max_participants: number | null;
  min_participants: number | null;
  organizer_id: string;
  status: "active" | "cancelled";
  cancel_reason: string;
  cancelled_at: string | null;
  hidden_at: string | null;
  chat_closed_at: string | null;
  chat_closed_by: string | null;
  reminder_24_sent_at: string | null;
  reminder_2_sent_at: string | null;
  created_at: string;
}

interface ActivityWithOrganizerRow extends ActivityRow {
  organizer_display_name: string;
  organizer_avatar_config: string | null;
  organizer_avatar_image: string | null;
  organizer_banned_at: string | null;
  organizer_verified_at: string | null;
}

interface ParticipantRow extends PublicUserRow {
  activity_id: string;
  user_id: string;
  joined_at: string;
  attended: number | null;
}

const ACTIVITY_SELECT = `
  SELECT a.*, u.display_name AS organizer_display_name, u.avatar_config AS organizer_avatar_config,
         u.avatar_image AS organizer_avatar_image,
         u.banned_at AS organizer_banned_at, u.verified_organizer_at AS organizer_verified_at
  FROM activities a
  JOIN users u ON u.id = a.organizer_id
`;

function getActivityRow(db: Db, activityId: string): ActivityWithOrganizerRow | undefined {
  return db.prepare(`${ACTIVITY_SELECT} WHERE a.id = ?`).get(activityId) as
    | ActivityWithOrganizerRow
    | undefined;
}

function effectiveStatus(row: ActivityRow, nowIso: string): ActivityEffectiveStatus {
  if (row.status === "cancelled") return "cancelled";
  return row.starts_at <= nowIso ? "finished" : "upcoming";
}

function getParticipantRows(db: Db, activityIds: string[], organizerId?: string): ParticipantRow[] {
  if (activityIds.length === 0) return [];
  const placeholders = activityIds.map(() => "?").join(", ");
  const order = organizerId
    ? "ORDER BY (p.user_id = ?) DESC, p.joined_at ASC, p.rowid ASC"
    : "ORDER BY p.joined_at ASC, p.rowid ASC";
  const params: string[] = [...activityIds];
  if (organizerId) params.push(organizerId);
  return db
    .prepare(
      `SELECT p.activity_id, p.user_id, p.joined_at, p.attended, u.display_name, u.avatar_config, u.avatar_image
       FROM participants p
       JOIN users u ON u.id = p.user_id
       WHERE p.activity_id IN (${placeholders})
       ${order}`,
    )
    .all(...params) as ParticipantRow[];
}

export function getOrganizerStats(
  db: Db,
  organizerId: string,
  now: Date = new Date(),
): OrganizerStats {
  const nowIso = now.toISOString();
  const organizer = getActorById(db, organizerId);
  const hosted = db
    .prepare(
      `SELECT COUNT(*) AS count FROM activities
       WHERE organizer_id = ? AND status = 'active' AND hidden_at IS NULL AND starts_at <= ?`,
    )
    .get(organizerId, nowIso) as { count: number };
  const marks = db
    .prepare(
      `SELECT COUNT(p.user_id) AS marked,
              COALESCE(SUM(CASE WHEN p.attended = 1 THEN 1 ELSE 0 END), 0) AS attended
       FROM participants p
       JOIN activities a ON a.id = p.activity_id
       WHERE a.organizer_id = ? AND a.status = 'active' AND a.hidden_at IS NULL
         AND a.starts_at <= ? AND p.user_id <> a.organizer_id AND p.attended IS NOT NULL`,
    )
    .get(organizerId, nowIso) as { marked: number; attended: number };
  return {
    verified: Boolean(organizer?.verified_organizer_at && !organizer.banned_at),
    hostedCount: hosted.count,
    markedCount: marks.marked,
    attendedCount: marks.attended,
    showRate: marks.marked > 0 ? Math.round((marks.attended / marks.marked) * 100) : null,
  };
}

export function hydrateActivityCards(
  db: Db,
  rows: ActivityWithOrganizerRow[],
  viewerId: string | null,
  now: Date,
): ActivityCardData[] {
  if (rows.length === 0) return [];
  const nowIso = now.toISOString();
  const blockedIds = getViewerBlockedIds(db, viewerId);
  const participantRows = getParticipantRows(
    db,
    rows.map((row) => row.id),
  );
  const byActivity = new Map<string, ParticipantRow[]>();
  for (const participant of participantRows) {
    const list = byActivity.get(participant.activity_id);
    if (list) list.push(participant);
    else byActivity.set(participant.activity_id, [participant]);
  }

  return rows.map((row) => {
    const allParticipants = byActivity.get(row.id) ?? [];
    const visibleParticipants = blockedIds.size
      ? allParticipants.filter((participant) => !blockedIds.has(participant.user_id))
      : allParticipants;
    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      category: row.category,
      startsAt: row.starts_at,
      city: row.city,
      district: row.district,
      place: row.place,
      participantsCount: visibleParticipants.length,
      maxParticipants: row.max_participants,
      minParticipants: row.min_participants,
      availability: getActivityAvailability(
        {
          kind: row.kind,
          status: row.status,
          startsAt: row.starts_at,
          participantsCount: allParticipants.length,
          maxParticipants: row.max_participants,
          minParticipants: row.min_participants,
        },
        now,
      ),
      organizer: toPublicUser({
        id: row.organizer_id,
        display_name: row.organizer_display_name,
        avatar_config: row.organizer_avatar_config,
        avatar_image: row.organizer_avatar_image,
      }),
      participantsPreview: visibleParticipants.slice(0, 3).map((participant) =>
        toPublicUser({
          id: participant.user_id,
          display_name: participant.display_name,
          avatar_config: participant.avatar_config,
          avatar_image: participant.avatar_image,
        }),
      ),
      status: effectiveStatus(row, nowIso),
      isOrganizer: Boolean(viewerId && viewerId === row.organizer_id),
      isParticipant: Boolean(
        viewerId && allParticipants.some((participant) => participant.user_id === viewerId),
      ),
    };
  });
}

function filterDateRange(
  filters: ActivityFilters,
  now: Date,
  timeZone: string,
): { start: string; end: string } | null {
  if (filters.date) return localDateRangeToUtc(filters.date, timeZone);
  if (filters.when === "today") {
    return localDateRangeToUtc(todayInAppTimezone(now, timeZone), timeZone);
  }
  if (filters.when === "weekend") return weekendRangeUtc(now, timeZone);
  return null;
}

export function listCatalog(
  db: Db,
  filters: ActivityFilters,
  viewerId: string | null = null,
  now: Date = new Date(),
  timeZone: string = getAppTimezone(),
): CatalogResult {
  const blockedIds = getViewerBlockedIds(db, viewerId);
  const rows = db
    .prepare(
      `${ACTIVITY_SELECT}
       WHERE a.status = 'active' AND a.hidden_at IS NULL AND a.starts_at > ? AND u.banned_at IS NULL
       ORDER BY a.starts_at ASC, a.created_at ASC`,
    )
    .all(now.toISOString()) as ActivityWithOrganizerRow[];

  const visibleRows = rows.filter((row) => !blockedIds.has(row.organizer_id));
  const all = hydrateActivityCards(db, visibleRows, viewerId, now);

  const cities = Array.from(new Set(all.map((activity) => activity.city))).sort((a, b) => {
    if (a === DEFAULT_CITY) return -1;
    if (b === DEFAULT_CITY) return 1;
    return a.localeCompare(b, "ru");
  });
  const districts = Array.from(
    new Set(all.map((activity) => activity.district).filter((district) => district.length > 0)),
  ).sort((a, b) => a.localeCompare(b, "ru"));

  const dateRange = filterDateRange(filters, now, timeZone);
  const activities = all.filter((activity) => {
    if (filters.type !== "all" && activity.kind !== filters.type) return false;
    if (filters.category && activity.category !== filters.category) return false;
    if (filters.city && activity.city !== filters.city) return false;
    if (filters.district && activity.district !== filters.district) return false;
    if (
      dateRange &&
      !(activity.startsAt >= dateRange.start && activity.startsAt < dateRange.end)
    ) {
      return false;
    }
    return true;
  });

  return {
    activities,
    cities,
    districts,
    totalUpcoming: all.length,
    featured: all[0] ?? null,
  };
}

export function getActivityDetails(
  db: Db,
  activityId: string,
  viewerId: string | null = null,
  now: Date = new Date(),
): ActivityDetails | null {
  const row = getActivityRow(db, activityId);
  if (!row) return null;

  const viewerRow = viewerId ? getActorById(db, viewerId) : undefined;
  const viewerIsAdmin = Boolean(
    viewerRow && !viewerRow.banned_at && viewerRow.role === "admin",
  );
  const nowIso = now.toISOString();
  const participantRows = getParticipantRows(db, [activityId], row.organizer_id);
  const rawCount = participantRows.length;
  const isParticipant = Boolean(
    viewerId && participantRows.some((participant) => participant.user_id === viewerId),
  );
  const isOrganizer = Boolean(viewerId && viewerId === row.organizer_id);
  const status = effectiveStatus(row, nowIso);
  const organizerBanned = Boolean(row.organizer_banned_at);

  if (!viewerIsAdmin) {
    if (row.hidden_at) return null;
    if (organizerBanned) return null;
    if (status === "cancelled" && !isParticipant) return null;
  }

  const blockedIds = viewerIsAdmin ? new Set<string>() : getViewerBlockedIds(db, viewerId);
  const visibleParticipants = blockedIds.size
    ? participantRows.filter((participant) => !blockedIds.has(participant.user_id))
    : participantRows;
  const started = row.starts_at <= nowIso;
  const canMarkAttendance = Boolean(
    isOrganizer && row.status === "active" && started && !row.hidden_at && !organizerBanned,
  );
  const participants: ActivityParticipant[] = visibleParticipants.map((participant) => ({
    id: participant.user_id,
    displayName: participant.display_name,
    avatarConfig: participant.avatar_config || null,
    avatarImage: participant.avatar_image || null,
    isOrganizer: participant.user_id === row.organizer_id,
    joinedAt: participant.joined_at,
    attended:
      isOrganizer && started && participant.user_id !== row.organizer_id
        ? participant.attended === null
          ? null
          : participant.attended === 1
        : null,
  }));

  const viewerIsComplete = Boolean(
    viewerRow && !viewerRow.banned_at && viewerRow.display_name.trim().length > 0,
  );
  const active = row.status === "active";
  const upcoming = row.starts_at > nowIso;
  const capacityFull = row.max_participants !== null && rawCount >= row.max_participants;
  const blockWithParticipant = viewerId
    ? hasBlockWithAnyParticipant(db, activityId, viewerId)
    : false;

  let joinDisabledReason: string | null = null;
  if (viewerId && !isParticipant) {
    if (row.hidden_at) {
      joinDisabledReason = "Активность скрыта модератором.";
    } else if (organizerBanned) {
      joinDisabledReason = "Организатор заблокирован — присоединиться нельзя.";
    } else if (!active) {
      joinDisabledReason = "Активность отменена.";
    } else if (!upcoming) {
      joinDisabledReason =
        row.kind === "meetup"
          ? "Встреча уже началась — присоединиться нельзя."
          : "Событие уже началось — присоединиться нельзя.";
    } else if (capacityFull) {
      joinDisabledReason = "Свободных мест не осталось.";
    } else if (blockWithParticipant) {
      joinDisabledReason = "Есть блокировка с одним из участников — присоединиться нельзя.";
    }
  }

  const canJoin = Boolean(
    viewerIsComplete &&
      !isParticipant &&
      active &&
      !row.hidden_at &&
      !organizerBanned &&
      upcoming &&
      !capacityFull &&
      !blockWithParticipant,
  );

  const canManage = Boolean(isOrganizer && active && !row.hidden_at && upcoming && !organizerBanned);
  const hasReported = Boolean(
    viewerId &&
      db
        .prepare(
          `SELECT 1 AS found FROM reports
           WHERE reporter_id = ? AND target_type = 'activity' AND target_activity_id = ?`,
        )
        .get(viewerId, activityId),
  );

  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description,
    category: row.category,
    startsAt: row.starts_at,
    city: row.city,
    district: row.district,
    place: row.place,
    sourceUrl: row.source_url,
    maxParticipants: row.max_participants,
    minParticipants: row.min_participants,
    organizer: toPublicUser({
      id: row.organizer_id,
      display_name: row.organizer_display_name,
      avatar_config: row.organizer_avatar_config,
      avatar_image: row.organizer_avatar_image,
    }),
    organizerStats: getOrganizerStats(db, row.organizer_id, now),
    availability: getActivityAvailability(
      {
        kind: row.kind,
        status: row.status,
        startsAt: row.starts_at,
        participantsCount: rawCount,
        maxParticipants: row.max_participants,
        minParticipants: row.min_participants,
      },
      now,
    ),
    cancelReason: row.cancel_reason,
    status,
    isCancelled: status === "cancelled",
    isFinished: status === "finished",
    isChatClosed: Boolean(row.chat_closed_at),
    chatClosedAt: row.chat_closed_at,
    isHidden: Boolean(row.hidden_at),
    organizerBanned,
    participantsCount: participants.length,
    participants,
    viewer: {
      isParticipant,
      isOrganizer,
      canJoin,
      joinDisabledReason,
      canLeave: Boolean(isParticipant && !isOrganizer && active && !row.hidden_at && upcoming),
      canCancel: canManage,
      canTransfer: Boolean(canManage && rawCount > 1),
      canPost: Boolean(
        isParticipant &&
          active &&
          !row.hidden_at &&
          !organizerBanned &&
          !row.chat_closed_at &&
          !blockWithParticipant,
      ),
      canMarkAttendance,
      isBlockedByViewer: Boolean(
        viewerId && hasBlockedUserDirectly(db, viewerId, row.organizer_id),
      ),
      hasReported,
    },
  };
}

export function createActivity(
  db: Db,
  actorId: string | null | undefined,
  raw: ActivityRawInput,
  now: Date = new Date(),
): string {
  const actor = requireCompleteActor(db, actorId);
  const parsed = parseActivityInput(raw, now, getAppTimezone());
  if (!parsed.ok) throw validationError(parsed.errors);
  const input = parsed.data;
  const nowIso = now.toISOString();

  const createLimit = checkRateLimit(
    `create-activity:${actor.id}`,
    20,
    60 * 60_000,
    now.getTime(),
  );
  if (!createLimit.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      "Слишком много новых встреч за короткое время. Попробуйте через час.",
    );
  }

  const activeCount = db
    .prepare(
      `SELECT COUNT(*) AS count FROM activities
       WHERE organizer_id = ? AND status = 'active' AND hidden_at IS NULL AND starts_at > ?`,
    )
    .get(actor.id, nowIso) as { count: number };
  if (activeCount.count >= MAX_ACTIVE_ACTIVITIES_PER_USER) {
    throw new AppError(
      "RATE_LIMITED",
      `У вас уже ${MAX_ACTIVE_ACTIVITIES_PER_USER} активных встреч и событий. Завершите или отмените часть, прежде чем создавать новые.`,
    );
  }

  const id = randomUUID();
  const apply = db.transaction(() => {
    db.prepare(
      `INSERT INTO activities
         (id, kind, title, description, category, starts_at, city, district, place, source_url,
          max_participants, min_participants, organizer_id, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
    ).run(
      id,
      input.kind,
      input.title,
      input.description,
      input.category,
      input.startsAt,
      input.city,
      input.district,
      input.place,
      input.sourceUrl,
      input.maxParticipants,
      input.minParticipants,
      actor.id,
      nowIso,
    );
    db.prepare(
      "INSERT INTO participants (activity_id, user_id, joined_at) VALUES (?, ?, ?)",
    ).run(id, actor.id, nowIso);
    logAudit(db, {
      actorId: actor.id,
      action: "activity.create",
      targetType: "activity",
      targetId: id,
      summary: `${input.kind === "meetup" ? "Создана встреча" : "Добавлено событие"} «${input.title}»`,
      now,
    });
  });
  apply.immediate();
  return id;
}

export function joinActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  const nowIso = now.toISOString();

  const apply = db.transaction(() => {
    const row = getActivityRow(db, activityId);
    if (!row || row.hidden_at || row.organizer_banned_at) {
      throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
    }
    if (row.status !== "active") {
      throw new AppError("CONFLICT", "Активность отменена — присоединиться нельзя.");
    }
    if (row.starts_at <= nowIso) {
      throw new AppError(
        "CONFLICT",
        row.kind === "meetup"
          ? "Встреча уже началась — присоединиться нельзя."
          : "Событие уже началось — присоединиться нельзя.",
      );
    }
    const existing = db
      .prepare("SELECT 1 AS found FROM participants WHERE activity_id = ? AND user_id = ?")
      .get(activityId, actor.id);
    if (existing) throw new AppError("CONFLICT", "Вы уже участвуете в этой активности.");

    if (row.max_participants !== null) {
      const count = db
        .prepare("SELECT COUNT(*) AS count FROM participants WHERE activity_id = ?")
        .get(activityId) as { count: number };
      if (count.count >= row.max_participants) {
        throw new AppError("CONFLICT", "Свободных мест не осталось.");
      }
    }
    if (hasBlockWithAnyParticipant(db, activityId, actor.id)) {
      throw new AppError(
        "FORBIDDEN",
        "Есть блокировка с одним из участников — присоединиться нельзя.",
      );
    }
    db.prepare(
      "INSERT INTO participants (activity_id, user_id, joined_at) VALUES (?, ?, ?)",
    ).run(activityId, actor.id, nowIso);

    insertNotification(
      db,
      {
        userId: row.organizer_id,
        type: "participant_joined",
        title: row.kind === "meetup" ? "Новый участник встречи" : "Новый участник события",
        body: `${actor.display_name} ${row.kind === "meetup" ? "присоединился(ась) к встрече" : "идёт на событие"} «${row.title}».`,
        link: `/activities/${activityId}`,
      },
      now,
    );
    logAudit(db, {
      actorId: actor.id,
      action: "activity.join",
      targetType: "activity",
      targetId: activityId,
      summary: `${actor.display_name || actor.email} ${row.kind === "meetup" ? "присоединился(ась) к встрече" : "идёт на событие"} «${row.title}»`,
      now,
    });
  });
  apply.immediate();
}

export function leaveActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  const nowIso = now.toISOString();

  const apply = db.transaction(() => {
    const row = getActivityRow(db, activityId);
    if (!row || row.hidden_at || row.organizer_banned_at) {
      throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
    }
    if (row.organizer_id === actor.id) {
      throw new AppError(
        "FORBIDDEN",
        row.kind === "meetup"
          ? "Вы организатор встречи. Передайте роль другому участнику или отмените встречу."
          : "Вы автор события. Передайте роль другому участнику или отмените событие.",
      );
    }
    if (row.status !== "active") {
      throw new AppError("CONFLICT", "Активность отменена — выйти нельзя.");
    }
    if (row.starts_at <= nowIso) {
      throw new AppError(
        "CONFLICT",
        row.kind === "meetup"
          ? "Встреча уже началась — выйти нельзя."
          : "Событие уже началось — выйти нельзя.",
      );
    }
    const result = db
      .prepare("DELETE FROM participants WHERE activity_id = ? AND user_id = ?")
      .run(activityId, actor.id);
    if (result.changes === 0) {
      throw new AppError("CONFLICT", "Вы не участвуете в этой активности.");
    }

    insertNotification(
      db,
      {
        userId: row.organizer_id,
        type: "participant_left",
        title: "Участник вышел",
        body: `${actor.display_name} больше не ${row.kind === "meetup" ? "идёт на встречу" : "идёт на событие"} «${row.title}».`,
        link: `/activities/${activityId}`,
      },
      now,
    );
    logAudit(db, {
      actorId: actor.id,
      action: "activity.leave",
      targetType: "activity",
      targetId: activityId,
      summary: `${actor.display_name || actor.email} ${row.kind === "meetup" ? "вышел(ла) из встречи" : "вышел(ла) из события"} «${row.title}»`,
      now,
    });
  });
  apply.immediate();
}

export function transferOrganizerAndLeave(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  newOrganizerId: string,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  const nowIso = now.toISOString();

  const apply = db.transaction(() => {
    const row = getActivityRow(db, activityId);
    if (!row || row.hidden_at || row.organizer_banned_at) {
      throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
    }
    if (row.organizer_id !== actor.id) {
      throw new AppError("FORBIDDEN", "Только организатор может передать роль.");
    }
    if (row.status !== "active") {
      throw new AppError("CONFLICT", "Активность отменена — передать роль нельзя.");
    }
    if (row.starts_at <= nowIso) {
      throw new AppError(
        "CONFLICT",
        row.kind === "meetup"
          ? "Встреча уже началась — передать роль и выйти нельзя."
          : "Событие уже началось — передать роль и выйти нельзя.",
      );
    }
    if (!newOrganizerId || newOrganizerId === actor.id) {
      throw new AppError("VALIDATION", "Выберите другого участника.", {
        newOrganizerId: "Выберите другого участника",
      });
    }
    const nextOrganizer = db
      .prepare(
        `SELECT u.id, u.banned_at
         FROM participants p JOIN users u ON u.id = p.user_id
         WHERE p.activity_id = ? AND p.user_id = ?`,
      )
      .get(activityId, newOrganizerId) as { id: string; banned_at: string | null } | undefined;
    if (!nextOrganizer) {
      throw new AppError("VALIDATION", "Этот пользователь не участвует в активности.", {
        newOrganizerId: "Выберите участника этой активности",
      });
    }
    if (nextOrganizer.banned_at) {
      throw new AppError("VALIDATION", "Этот участник заблокирован и не может стать организатором.", {
        newOrganizerId: "Выберите другого участника",
      });
    }
    const count = db
      .prepare("SELECT COUNT(*) AS count FROM participants WHERE activity_id = ?")
      .get(activityId) as { count: number };
    if (count.count < 2) {
      throw new AppError(
        "CONFLICT",
        "В активности пока только вы. Отмените её, чтобы закрыть.",
      );
    }
    db.prepare("UPDATE activities SET organizer_id = ? WHERE id = ?").run(newOrganizerId, activityId);
    db.prepare("DELETE FROM participants WHERE activity_id = ? AND user_id = ?").run(
      activityId,
      actor.id,
    );
    insertNotification(
      db,
      {
        userId: newOrganizerId,
        type: "organizer_transferred",
        title: row.kind === "meetup" ? "Вы теперь организатор встречи" : "Вы теперь автор события",
        body: `Вы приняли управление «${row.title}». Участники и обсуждение уже доступны в карточке.`,
        link: `/activities/${activityId}`,
      },
      now,
    );
    logAudit(db, {
      actorId: actor.id,
      action: "activity.transfer",
      targetType: "activity",
      targetId: activityId,
      summary: `${actor.display_name || actor.email} передал(а) роль организатора в «${row.title}»`,
      now,
    });
  });
  apply.immediate();
}

export function cancelActivity(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  const nowIso = now.toISOString();

  const apply = db.transaction(() => {
    const row = getActivityRow(db, activityId);
    if (!row || row.hidden_at || row.organizer_banned_at) {
      throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
    }
    if (row.organizer_id !== actor.id) {
      throw new AppError("FORBIDDEN", "Только организатор может отменить активность.");
    }
    if (row.status !== "active") {
      throw new AppError("CONFLICT", "Активность уже отменена.");
    }
    if (row.starts_at <= nowIso) {
      throw new AppError(
        "CONFLICT",
        row.kind === "meetup"
          ? "Встреча уже началась — отменить её нельзя."
          : "Событие уже началось — отменить его нельзя.",
      );
    }
    db.prepare(
      "UPDATE activities SET status = 'cancelled', cancelled_at = ?, cancel_reason = 'organizer' WHERE id = ?",
    ).run(nowIso, activityId);

    for (const userId of participantIdsExcept(db, activityId, actor.id)) {
      insertNotification(
        db,
        {
          userId,
          type: "activity_cancelled",
          title: row.kind === "meetup" ? "Встреча отменена" : "Событие отменено",
          body: `Организатор отменил(а) «${row.title}». Страница осталась доступной, обсуждение — только для чтения.`,
          link: `/activities/${activityId}`,
        },
        now,
      );
    }
    logAudit(db, {
      actorId: actor.id,
      action: "activity.cancel",
      targetType: "activity",
      targetId: activityId,
      summary: `${actor.display_name || actor.email} ${row.kind === "meetup" ? "отменил(а) встречу" : "отменил(а) событие"} «${row.title}»`,
      now,
    });
  });
  apply.immediate();
}

export function markAttendance(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  attendedUserIds: string[],
  now: Date = new Date(),
): { total: number; attended: number } {
  const actor = requireCompleteActor(db, actorId);
  const nowIso = now.toISOString();

  const apply = db.transaction(() => {
    const row = getActivityRow(db, activityId);
    if (!row || row.hidden_at || row.organizer_banned_at) {
      throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
    }
    if (row.organizer_id !== actor.id) {
      throw new AppError("FORBIDDEN", "Отмечать явку может только организатор.");
    }
    if (row.status !== "active") {
      throw new AppError("CONFLICT", "Активность отменена — отмечать явку нельзя.");
    }
    if (row.starts_at > nowIso) {
      throw new AppError("CONFLICT", "Отмечать явку можно только после начала встречи.");
    }

    const others = db
      .prepare("SELECT user_id FROM participants WHERE activity_id = ? AND user_id <> ?")
      .all(activityId, actor.id) as Array<{ user_id: string }>;
    const allowed = new Set(others.map((participant) => participant.user_id));
    const attended = new Set(attendedUserIds.filter((id) => allowed.has(id)));
    const update = db.prepare(
      "UPDATE participants SET attended = ?, attendance_marked_at = ? WHERE activity_id = ? AND user_id = ?",
    );
    for (const participant of others) {
      update.run(attended.has(participant.user_id) ? 1 : 0, nowIso, activityId, participant.user_id);
    }
    logAudit(db, {
      actorId: actor.id,
      action: "activity.attendance",
      targetType: "activity",
      targetId: activityId,
      summary: `${actor.display_name || actor.email} отметил(а) явку в «${row.title}»: ${attended.size} из ${others.length}`,
      now,
    });
    return { total: others.length, attended: attended.size };
  });
  return apply.immediate();
}

function participantIdsExcept(db: Db, activityId: string, excludedUserId: string): string[] {
  const rows = db
    .prepare("SELECT user_id FROM participants WHERE activity_id = ? AND user_id <> ?")
    .all(activityId, excludedUserId) as Array<{ user_id: string }>;
  return rows.map((row) => row.user_id);
}

export function listMyActivities(
  db: Db,
  actorId: string | null | undefined,
  now: Date = new Date(),
): MyActivitiesResult {
  const actor = requireCompleteActor(db, actorId);
  const rows = db
    .prepare(
      `${ACTIVITY_SELECT}
       WHERE a.hidden_at IS NULL
         AND (
           a.organizer_id = ?
           OR EXISTS (SELECT 1 FROM participants p WHERE p.activity_id = a.id AND p.user_id = ?)
         )
       ORDER BY a.starts_at ASC, a.created_at ASC`,
    )
    .all(actor.id, actor.id) as ActivityWithOrganizerRow[];
  const cards = hydrateActivityCards(db, rows, actor.id, now);
  return {
    upcoming: cards.filter((card) => card.status === "upcoming"),
    archive: cards
      .filter((card) => card.status !== "upcoming")
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
  };
}

export function listOrganizerUpcomingActivities(
  db: Db,
  organizerId: string,
  viewerId: string | null,
  includeUnavailable: boolean,
  now: Date = new Date(),
): ActivityCardData[] {
  const blockedIds = getViewerBlockedIds(db, viewerId);
  if (blockedIds.has(organizerId)) return [];
  const rows = db
    .prepare(
      `${ACTIVITY_SELECT}
       WHERE a.organizer_id = ? AND a.status = 'active' AND a.starts_at > ?
         ${includeUnavailable ? "" : "AND a.hidden_at IS NULL AND u.banned_at IS NULL"}
       ORDER BY a.starts_at ASC, a.created_at ASC`,
    )
    .all(organizerId, now.toISOString()) as ActivityWithOrganizerRow[];
  return hydrateActivityCards(db, rows, viewerId, now);
}

export function getSeatsLeft(card: {
  participantsCount: number;
  maxParticipants: number | null;
}): number | null {
  if (card.maxParticipants === null) return null;
  return Math.max(0, card.maxParticipants - card.participantsCount);
}

export const MAX_PARTICIPANTS = LIMITS.participantsMax;
