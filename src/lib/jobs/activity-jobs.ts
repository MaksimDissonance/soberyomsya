import type { Db } from "@/lib/db";
import { ACTIVITY_KIND_META } from "@/lib/constants";
import {
  AUTO_CANCEL_BEFORE_HOURS,
  REMINDER_FIRST_HOURS,
  REMINDER_SECOND_HOURS,
} from "@/lib/activities/availability";
import { insertNotification } from "@/lib/notifications/service";
import { logAudit } from "@/lib/audit/service";
import { appUrl, isSmtpConfigured, sendEmail } from "@/lib/mail";
import { formatCardDate, getAppTimezone } from "@/lib/time";

const HOUR_MS = 60 * 60 * 1000;

export interface ActivityJobsResult {
  autoCancelled: number;
  reminders24: number;
  reminders2: number;
  emailsSent: number;
}

interface JobActivityRow {
  id: string;
  kind: "meetup" | "event";
  title: string;
  starts_at: string;
  city: string;
  place: string;
  organizer_id: string;
  min_participants: number | null;
  created_at: string;
  participants_count: number;
}

interface ParticipantIdRow {
  user_id: string;
}

function activeJobActivitySelect(db: Db, extraWhere: string, params: unknown[]): JobActivityRow[] {
  return db
    .prepare(
      `SELECT a.id, a.kind, a.title, a.starts_at, a.city, a.place, a.organizer_id,
              a.min_participants, a.created_at,
              (SELECT COUNT(*) FROM participants p WHERE p.activity_id = a.id) AS participants_count
       FROM activities a
       WHERE a.status = 'active' AND a.hidden_at IS NULL ${extraWhere}
       ORDER BY a.starts_at ASC`,
    )
    .all(...params) as JobActivityRow[];
}

function participantIds(db: Db, activityId: string): string[] {
  const rows = db
    .prepare("SELECT user_id FROM participants WHERE activity_id = ?")
    .all(activityId) as ParticipantIdRow[];
  return rows.map((row) => row.user_id);
}

function insertReminders(
  db: Db,
  rows: JobActivityRow[],
  now: Date,
  hours: 24 | 2,
): number {
  const timeZone = getAppTimezone();
  let created = 0;
  for (const row of rows) {
    const meta = ACTIVITY_KIND_META[row.kind];
    const when = formatCardDate(row.starts_at, timeZone);
    const title =
      hours === 24
        ? row.kind === "meetup"
          ? "Напоминание о встрече"
          : "Напоминание о событии"
        : row.kind === "meetup"
          ? "Встреча скоро начнётся"
          : "Событие скоро начнётся";
    const tail =
      hours === 24
        ? "Если планы изменились, выйдите из встречи заранее, чтобы освободить место."
        : "Проверьте, как добраться, и приходите чуть заранее.";
    const body = `${meta.label}: «${row.title}». ${when} · ${row.city}, ${row.place}. ${tail}`;
    for (const userId of participantIds(db, row.id)) {
      insertNotification(
        db,
        {
          userId,
          type: hours === 24 ? "reminder_24h" : "reminder_2h",
          title,
          body,
          link: `/activities/${row.id}`,
        },
        now,
      );
      created += 1;
    }
  }
  return created;
}

/**
 * Фоновые задачи: автоотмена недобравших встреч, напоминания за 24 и 2 часа,
 * отправка накопившихся писем (если настроен SMTP).
 * Безопасно запускать повторно: все действия идемпотентны по полям-маркерам.
 */
export async function runActivityJobs(
  db: Db,
  now: Date = new Date(),
): Promise<ActivityJobsResult> {
  const nowIso = now.toISOString();
  const nowMs = now.getTime();
  let autoCancelled = 0;
  let reminders24 = 0;
  let reminders2 = 0;

  const apply = db.transaction(() => {
    // 1. Автоотмена встреч, которые не набрали минимум за 4 часа до начала.
    // Не трогаем встречи, созданные позже чем за 4 часа до старта.
    const cancelCutoffIso = new Date(nowMs + AUTO_CANCEL_BEFORE_HOURS * HOUR_MS).toISOString();
    const cancelCandidates = activeJobActivitySelect(
      db,
      "AND a.kind = 'meetup' AND a.min_participants IS NOT NULL AND a.starts_at > ? AND a.starts_at <= ?",
      [nowIso, cancelCutoffIso],
    );
    for (const row of cancelCandidates) {
      const minimum = row.min_participants ?? 2;
      if (row.participants_count >= minimum) continue;
      const startsMs = new Date(row.starts_at).getTime();
      const createdMs = new Date(row.created_at).getTime();
      if (createdMs > startsMs - AUTO_CANCEL_BEFORE_HOURS * HOUR_MS) continue;

      db.prepare(
        `UPDATE activities
         SET status = 'cancelled', cancelled_at = ?, cancel_reason = 'minimum_not_reached'
         WHERE id = ? AND status = 'active'`,
      ).run(nowIso, row.id);

      for (const userId of participantIds(db, row.id)) {
        insertNotification(
          db,
          {
            userId,
            type: "activity_auto_cancelled",
            title: "Встреча отменена: не набралась группа",
            body: `«${row.title}» отменена: нужно было минимум ${minimum} участников, а собралось ${row.participants_count}. Загляните в афишу — там есть другие планы.`,
            link: `/activities/${row.id}`,
          },
          now,
        );
      }
      logAudit(db, {
        action: "activity.auto_cancel",
        targetType: "activity",
        targetId: row.id,
        summary: `Автоотмена встречи «${row.title}»: набралось ${row.participants_count} из минимума ${minimum}`,
        now,
      });
      autoCancelled += 1;
    }

    const twoHoursLaterIso = new Date(nowMs + REMINDER_SECOND_HOURS * HOUR_MS).toISOString();
    const dayLaterIso = new Date(nowMs + REMINDER_FIRST_HOURS * HOUR_MS).toISOString();

    // 2. Напоминание за 24 часа: только если до старта больше 2 часов,
    // чтобы не отправить сразу два письма.
    const due24 = activeJobActivitySelect(
      db,
      "AND a.reminder_24_sent_at IS NULL AND a.starts_at > ? AND a.starts_at <= ?",
      [twoHoursLaterIso, dayLaterIso],
    );
    reminders24 = insertReminders(db, due24, now, 24);
    for (const row of due24) {
      db.prepare("UPDATE activities SET reminder_24_sent_at = ? WHERE id = ?").run(nowIso, row.id);
    }

    // Если до старта меньше 2 часов, 24-часовое напоминание уже не нужно.
    db.prepare(
      `UPDATE activities SET reminder_24_sent_at = ?
       WHERE status = 'active' AND hidden_at IS NULL AND reminder_24_sent_at IS NULL
         AND starts_at > ? AND starts_at <= ?`,
    ).run(nowIso, nowIso, twoHoursLaterIso);

    // 3. Напоминание за 2 часа.
    const due2 = activeJobActivitySelect(
      db,
      "AND a.reminder_2_sent_at IS NULL AND a.starts_at > ? AND a.starts_at <= ?",
      [nowIso, twoHoursLaterIso],
    );
    reminders2 = insertReminders(db, due2, now, 2);
    for (const row of due2) {
      db.prepare(
        `UPDATE activities
         SET reminder_2_sent_at = ?, reminder_24_sent_at = COALESCE(reminder_24_sent_at, ?)
         WHERE id = ?`,
      ).run(nowIso, nowIso, row.id);
    }
  });
  apply.immediate();

  const emailsSent = await deliverPendingNotificationEmails(db, now);
  return { autoCancelled, reminders24, reminders2, emailsSent };
}

/**
 * Отправляет письма по уведомлениям, которые ещё не отправлялись.
 * Работает только при настроенном SMTP: без него уведомления остаются
 * доступными внутри сайта и не считаются отправленными.
 */
export async function deliverPendingNotificationEmails(
  db: Db,
  now: Date = new Date(),
  limit = 50,
): Promise<number> {
  if (!isSmtpConfigured()) return 0;

  const cutoffIso = new Date(now.getTime() - 24 * HOUR_MS).toISOString();
  const rows = db
    .prepare(
      `SELECT n.id, n.title, n.body, n.link, u.email, u.display_name
       FROM notifications n
       JOIN users u ON u.id = n.user_id
       WHERE n.emailed_at IS NULL AND n.read_at IS NULL
         AND n.created_at >= ? AND u.banned_at IS NULL
       ORDER BY n.created_at ASC
       LIMIT ?`,
    )
    .all(cutoffIso, limit) as Array<{
    id: string;
    title: string;
    body: string;
    link: string;
    email: string;
    display_name: string;
  }>;

  let sent = 0;
  for (const row of rows) {
    const greeting = row.display_name.trim() ? `${row.display_name.trim()}, ` : "";
    try {
      await sendEmail({
        to: row.email,
        subject: `Соберёмся: ${row.title}`,
        text: [
          `${greeting}${row.body}`,
          "",
          `Открыть: ${appUrl(row.link)}`,
          "",
          "Вы получили это письмо, потому что участвуете во встрече или событии на «Соберёмся».",
        ].join("\n"),
      });
      db.prepare("UPDATE notifications SET emailed_at = ? WHERE id = ?").run(
        now.toISOString(),
        row.id,
      );
      sent += 1;
    } catch (error) {
      console.error("Не удалось отправить письмо-уведомление:", error);
      break;
    }
  }
  return sent;
}
