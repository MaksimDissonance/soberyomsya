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
import { getAppTimezone, localDateRangeToUtc } from "@/lib/time";
import {
  getViewerBlockedIds,
  hasBlockWithAnyParticipant,
  hasBlockedUserDirectly,
} from "@/lib/social/blocks";

export interface ActivityRow {
  id: string;
  kind: ActivityKind;
  title: string;
  description: string;
  category: Category;
  starts_at: string;
  city: string;
  place: string;
  source_url: string | null;
  max_participants: number | null;
  organizer_id: string;
  status: "active" | "cancelled";
  cancelled_at: string | null;
  hidden_at: string | null;
  created_at: string;
}

interface ActivityWithOrganizerRow extends ActivityRow {
  organizer_display_name: string;
  organizer_avatar_config: string | null;
  organizer_banned_at: string | null;
}

interface ParticipantRow extends PublicUserRow {
  activity_id: string;
  user_id: string;
  joined_at: string;
}

const ACTIVITY_SELECT = `
  SELECT a.*, u.display_name AS organizer_display_name, u.avatar_config AS organizer_avatar_config,
         u.banned_at AS organizer_banned_at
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
      `SELECT p.activity_id, p.user_id, p.joined_at, u.display_name, u.avatar_config
       FROM participants p
       JOIN users u ON u.id = p.user_id
       WHERE p.activity_id IN (${placeholders})
       ${order}`,
    )
    .all(...params) as ParticipantRow[];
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
      place: row.place,
      participantsCount: visibleParticipants.length,
      maxParticipants: row.max_participants,
      organizer: toPublicUser({
        id: row.organizer_id,
        display_name: row.organizer_display_name,
        avatar_config: row.organizer_avatar_config,
      }),
      participantsPreview: visibleParticipants.slice(0, 3).map((participant) =>
        toPublicUser({
          id: participant.user_id,
          display_name: participant.display_name,
          avatar_config: participant.avatar_config,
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

  const dateRange = filters.date ? localDateRangeToUtc(filters.date, timeZone) : null;
  const activities = all.filter((activity) => {
    if (filters.type !== "all" && activity.kind !== filters.type) return false;
    if (filters.category && activity.category !== filters.category) return false;
    if (filters.city && activity.city !== filters.city) return false;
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
  const participants: ActivityParticipant[] = visibleParticipants.map((participant) => ({
    id: participant.user_id,
    displayName: participant.display_name,
    avatarConfig: participant.avatar_config || null,
    isOrganizer: participant.user_id === row.organizer_id,
    joinedAt: participant.joined_at,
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
    place: row.place,
    sourceUrl: row.source_url,
    maxParticipants: row.max_participants,
    organizer: toPublicUser({
      id: row.organizer_id,
      display_name: row.organizer_display_name,
      avatar_config: row.organizer_avatar_config,
    }),
    status,
    isCancelled: status === "cancelled",
    isFinished: status === "finished",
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
        isParticipant && active && !row.hidden_at && !organizerBanned && !blockWithParticipant,
      ),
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
  const id = randomUUID();
  const nowIso = now.toISOString();

  const apply = db.transaction(() => {
    db.prepare(
      `INSERT INTO activities
         (id, kind, title, description, category, starts_at, city, place, source_url,
          max_participants, organizer_id, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
    ).run(
      id,
      input.kind,
      input.title,
      input.description,
      input.category,
      input.startsAt,
      input.city,
      input.place,
      input.sourceUrl,
      input.maxParticipants,
      actor.id,
      nowIso,
    );
    db.prepare(
      "INSERT INTO participants (activity_id, user_id, joined_at) VALUES (?, ?, ?)",
    ).run(id, actor.id, nowIso);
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
      "UPDATE activities SET status = 'cancelled', cancelled_at = ? WHERE id = ?",
    ).run(nowIso, activityId);
  });
  apply.immediate();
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
