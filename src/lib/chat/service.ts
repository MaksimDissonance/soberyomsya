import type { Db } from "@/lib/db";
import { LIMITS } from "@/lib/constants";
import type { ActivityKind } from "@/lib/constants";
import type { ChatMessageView, ChatReadOnlyReason } from "@/lib/types";
import { AppError } from "@/lib/errors";
import { validationError } from "@/lib/forms";
import {
  requireAdminActor,
  requireCompleteActor,
  type ActorRow,
} from "@/lib/auth/actors";
import { parseMessageBody } from "@/lib/validation";
import { formatMessageTime, getAppTimezone } from "@/lib/time";
import { hasBlockWithAnyParticipant } from "@/lib/social/blocks";
import { logAudit } from "@/lib/audit/service";

interface ChatActivityRow {
  id: string;
  title: string;
  kind: ActivityKind;
  status: "active" | "cancelled";
  organizer_id: string;
  hidden_at: string | null;
  chat_closed_at: string | null;
  organizer_banned_at: string | null;
}

interface MessageRow {
  id: number;
  activity_id: string;
  body: string;
  created_at: string;
  author_id: string;
  author_name: string;
  author_avatar: string | null;
  author_avatar_image: string | null;
}

const BLOCK_FILTER = `
  NOT EXISTS (
    SELECT 1 FROM user_blocks b
    WHERE (b.blocker_id = ? AND b.blocked_id = m.user_id)
       OR (b.blocker_id = m.user_id AND b.blocked_id = ?)
  )
`;

function getChatActivity(db: Db, activityId: string): ChatActivityRow | undefined {
  return db
    .prepare(
      `SELECT a.id, a.title, a.kind, a.status, a.organizer_id, a.hidden_at, a.chat_closed_at,
              u.banned_at AS organizer_banned_at
       FROM activities a
       JOIN users u ON u.id = a.organizer_id
       WHERE a.id = ?`,
    )
    .get(activityId) as ChatActivityRow | undefined;
}

function requireParticipantContext(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
): { actor: ActorRow; activity: ChatActivityRow } {
  const actor = requireCompleteActor(db, actorId);
  const activity = getChatActivity(db, activityId);
  if (!activity || activity.hidden_at || activity.organizer_banned_at) {
    throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");
  }
  const participant = db
    .prepare("SELECT 1 AS found FROM participants WHERE activity_id = ? AND user_id = ?")
    .get(activityId, actor.id);
  if (!participant) {
    throw new AppError("FORBIDDEN", "Обсуждение доступно только участникам.");
  }
  return { actor, activity };
}

function toMessageView(row: MessageRow, now: Date): ChatMessageView {
  return {
    id: row.id,
    activityId: row.activity_id,
    body: row.body,
    createdAt: row.created_at,
    timeLabel: formatMessageTime(row.created_at, getAppTimezone(), now),
    author: {
      id: row.author_id,
      displayName: row.author_name,
      avatarConfig: row.author_avatar || null,
      avatarImage: row.author_avatar_image || null,
    },
  };
}

function getReadOnlyReason(
  db: Db,
  activity: ChatActivityRow,
  actorId: string,
): ChatReadOnlyReason | null {
  if (activity.status !== "active" || activity.hidden_at || activity.organizer_banned_at) {
    return "cancelled";
  }
  if (activity.chat_closed_at) return "closed";
  if (hasBlockWithAnyParticipant(db, activity.id, actorId)) return "blocked";
  return null;
}

export function listRecentMessages(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
): ChatMessageView[] {
  const { actor } = requireParticipantContext(db, actorId, activityId);
  const rows = db
    .prepare(
      `SELECT * FROM (
         SELECT m.id, m.activity_id, m.body, m.created_at,
                u.id AS author_id, u.display_name AS author_name, u.avatar_config AS author_avatar,
                u.avatar_image AS author_avatar_image
         FROM messages m
         JOIN users u ON u.id = m.user_id
         WHERE m.activity_id = ? AND ${BLOCK_FILTER}
         ORDER BY m.id DESC
         LIMIT ?
       ) AS recent
       ORDER BY id ASC`,
    )
    .all(activityId, actor.id, actor.id, LIMITS.chatHistory) as MessageRow[];
  return rows.map((row) => toMessageView(row, now));
}

export function listMessagesAfter(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  afterId: number,
  now: Date = new Date(),
): { messages: ChatMessageView[]; canPost: boolean; readOnlyReason: ChatReadOnlyReason | null } {
  const { actor, activity } = requireParticipantContext(db, actorId, activityId);
  const safeAfterId = Number.isFinite(afterId) && afterId > 0 ? Math.floor(afterId) : 0;
  const rows = db
    .prepare(
      `SELECT m.id, m.activity_id, m.body, m.created_at,
              u.id AS author_id, u.display_name AS author_name, u.avatar_config AS author_avatar,
              u.avatar_image AS author_avatar_image
       FROM messages m
       JOIN users u ON u.id = m.user_id
       WHERE m.activity_id = ? AND m.id > ? AND ${BLOCK_FILTER}
       ORDER BY m.id ASC
       LIMIT ?`,
    )
    .all(activityId, safeAfterId, actor.id, actor.id, LIMITS.chatPollLimit) as MessageRow[];
  const readOnlyReason = getReadOnlyReason(db, activity, actor.id);
  return {
    messages: rows.map((row) => toMessageView(row, now)),
    canPost: readOnlyReason === null,
    readOnlyReason,
  };
}

export function sendMessage(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  rawBody: string,
  now: Date = new Date(),
): ChatMessageView {
  const parsedBody = parseMessageBody(rawBody);
  if (!parsedBody.ok) {
    throw validationError({ body: parsedBody.message });
  }
  const nowIso = now.toISOString();

  let messageId = 0;
  let author: ActorRow | null = null;

  const apply = db.transaction(() => {
    const { actor, activity } = requireParticipantContext(db, actorId, activityId);
    if (activity.status !== "active") {
      throw new AppError(
        "FORBIDDEN",
        "Обсуждение доступно только для чтения: активность отменена.",
      );
    }
    if (activity.chat_closed_at) {
      throw new AppError(
        "FORBIDDEN",
        "Обсуждение закрыто администратором: отправлять сообщения нельзя.",
      );
    }
    if (hasBlockWithAnyParticipant(db, activityId, actor.id)) {
      throw new AppError(
        "FORBIDDEN",
        "Нельзя отправить сообщение: у вас есть блокировка с одним из участников.",
      );
    }
    const result = db
      .prepare(
        "INSERT INTO messages (activity_id, user_id, body, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(activityId, actor.id, parsedBody.body, nowIso);
    messageId = Number(result.lastInsertRowid);
    author = actor;
  });
  apply.immediate();

  const insertedAuthor = author as ActorRow | null;
  if (!insertedAuthor) throw new AppError("FORBIDDEN", "Не удалось отправить сообщение.");
  return {
    id: messageId,
    activityId,
    body: parsedBody.body,
    createdAt: nowIso,
    timeLabel: formatMessageTime(nowIso, getAppTimezone(), now),
    author: {
      id: insertedAuthor.id,
      displayName: insertedAuthor.display_name,
      avatarConfig: insertedAuthor.avatar_config || null,
      avatarImage: insertedAuthor.avatar_image || null,
    },
  };
}

/** Полный список сообщений для администратора: без фильтра блокировок и без участия в активности. */
export function listAdminChatMessages(
  db: Db,
  actorId: string | null | undefined,
  activityId: string,
  now: Date = new Date(),
  limit = 200,
): ChatMessageView[] {
  requireAdminActor(db, actorId);
  const activity = db.prepare("SELECT id FROM activities WHERE id = ?").get(activityId);
  if (!activity) throw new AppError("NOT_FOUND", "Встреча или событие не найдены.");

  const safeLimit = Math.min(500, Math.max(1, limit));
  const rows = db
    .prepare(
      `SELECT * FROM (
         SELECT m.id, m.activity_id, m.body, m.created_at,
                u.id AS author_id, u.display_name AS author_name, u.avatar_config AS author_avatar,
                u.avatar_image AS author_avatar_image
         FROM messages m
         JOIN users u ON u.id = m.user_id
         WHERE m.activity_id = ?
         ORDER BY m.id DESC
         LIMIT ?
       ) AS recent
       ORDER BY id ASC`,
    )
    .all(activityId, safeLimit) as MessageRow[];
  return rows.map((row) => toMessageView(row, now));
}

/** Удаление сообщения администратором с записью в журнал. Возвращает id активности. */
export function adminDeleteMessage(
  db: Db,
  actorId: string | null | undefined,
  messageId: number,
  now: Date = new Date(),
): string {
  const admin = requireAdminActor(db, actorId);
  const message = db
    .prepare(
      `SELECT m.id, m.activity_id, m.body, m.user_id, a.title AS activity_title,
              u.display_name AS author_name, u.email AS author_email
       FROM messages m
       JOIN activities a ON a.id = m.activity_id
       JOIN users u ON u.id = m.user_id
       WHERE m.id = ?`,
    )
    .get(messageId) as
    | {
        id: number;
        activity_id: string;
        body: string;
        user_id: string;
        activity_title: string;
        author_name: string;
        author_email: string;
      }
    | undefined;
  if (!message) throw new AppError("NOT_FOUND", "Сообщение не найдено.");

  const excerpt = message.body.length > 80 ? `${message.body.slice(0, 77)}…` : message.body;
  const apply = db.transaction(() => {
    db.prepare("DELETE FROM messages WHERE id = ?").run(messageId);
    logAudit(db, {
      actorId: admin.id,
      action: "admin.message_delete",
      targetType: "activity",
      targetId: message.activity_id,
      summary: `Удалено сообщение #${messageId} в «${message.activity_title}» (автор: ${message.author_name || message.author_email}): «${excerpt}»`,
      now,
    });
  });
  apply.immediate();
  return message.activity_id;
}
