import type { Metadata } from "next";
import Link from "next/link";
import { Bell, BellRing, CheckCheck } from "lucide-react";
import { requireUserPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import {
  countUnreadNotifications,
  listNotifications,
} from "@/lib/notifications/service";
import { markAllNotificationsReadAction } from "@/app/actions/notifications";
import { firstParam } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { NoticeBanner } from "@/components/ui/notice-banner";

export const metadata: Metadata = { title: "Уведомления" };

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const user = await requireUserPage("/notifications");
  const db = getDb();
  const now = new Date();
  const notifications = listNotifications(db, user.id, 50, now);
  const unread = countUnreadNotifications(db, user.id);
  const justRead = firstParam(params.read) === "1";

  return (
    <div className="container-page max-w-3xl py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Новости</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold text-ink sm:text-4xl">
            <Bell size={28} className="text-accent" aria-hidden="true" />
            Уведомления
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Напоминания о встречах, изменения в составе участников и отмены. Письма дублируются на
            email, если почта настроена.
          </p>
        </div>
        {unread > 0 && (
          <form action={markAllNotificationsReadAction}>
            <button type="submit" className="btn btn-outline btn-sm">
              <CheckCheck size={16} aria-hidden="true" />
              Отметить все прочитанными
            </button>
          </form>
        )}
      </div>

      {justRead && (
        <NoticeBanner tone="success" className="mt-5">
          Все уведомления отмечены как прочитанные.
        </NoticeBanner>
      )}

      {notifications.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={<Bell size={23} />}
          title="Пока нет уведомлений"
          description="Когда вы присоединитесь к встрече или создадите свою, здесь появятся напоминания и новости о ней."
          action={
            <Link href="/#meetings" className="btn btn-primary">
              Смотреть афишу
            </Link>
          }
        />
      ) : (
        <ul className="mt-6 space-y-3">
          {notifications.map((notification) => {
            const isUnread = notification.readAt === null;
            return (
              <li key={notification.id}>
                <Link
                  href={notification.link}
                  className="card flex items-start gap-3 p-4 no-underline transition-colors hover:border-ink/30 sm:p-5"
                  style={isUnread ? { borderColor: "var(--accent)" } : undefined}
                >
                  <span
                    className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: isUnread ? "var(--accent-soft)" : "var(--surface-2)",
                      color: isUnread ? "var(--accent-soft-ink)" : "var(--muted)",
                    }}
                    aria-hidden="true"
                  >
                    {isUnread ? <BellRing size={17} /> : <Bell size={17} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-ink">{notification.title}</span>
                      {isUnread && <span className="badge badge-accent">Новое</span>}
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted">
                      {notification.body}
                    </span>
                    <span className="mt-1.5 block text-xs text-muted">{notification.timeLabel}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
