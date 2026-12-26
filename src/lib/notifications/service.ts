import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import type { NotificationView } from "@/lib/types";
import { formatMessageTime, getAppTimezone } from "@/lib/time";

export interface NotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  link: string;
}

/** Добавляет уведомление в рамках текущего соединения/транзакции. */
export function insertNotification(db: Db, input: NotificationInput, now: Date = new Date()): string {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, body, link, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, input.userId, input.type, input.title, input.body, input.link, now.toISOString());
  return id;
}

export function listNotifications(
  db: Db,
  userId: string,
  limit = 50,
  now: Date = new Date(),
): NotificationView[] {
  const rows = db
    .prepare(
      `SELECT id, type, title, body, link, created_at, read_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC, rowid DESC
       LIMIT ?`,
    )
    .all(userId, limit) as Array<{
    id: string;
    type: string;
    title: string;
    body: string;
    link: string;
    created_at: string;
    read_at: string | null;
  }>;
  const timeZone = getAppTimezone();
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    link: row.link,
    createdAt: row.created_at,
    timeLabel: formatMessageTime(row.created_at, timeZone, now),
    readAt: row.read_at,
  }));
}

export function countUnreadNotifications(db: Db, userId: string): number {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .get(userId) as { count: number };
  return row.count;
}

export function markAllNotificationsRead(
  db: Db,
  userId: string,
  now: Date = new Date(),
): number {
  const result = db
    .prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL")
    .run(now.toISOString(), userId);
  return result.changes;
}
