import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  EyeOff,
  Flag,
  Lock,
  MessageCircle,
  ScrollText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import {
  getAdminDashboardStats,
  listAdminActivities,
  listReportsForAdmin,
} from "@/lib/admin/service";
import { listAuditLogs } from "@/lib/audit/service";
import { formatShortDate } from "@/lib/time";
import { ACTIVITY_KIND_META, REPORT_REASON_LABELS } from "@/lib/constants";

export const metadata: Metadata = { title: "Обзор" };

export default async function AdminOverviewPage() {
  const admin = await requireAdminPage();
  const db = getDb();
  const stats = getAdminDashboardStats(db, admin.id);
  const recentLogs = listAuditLogs(db, { limit: 8 }).items;
  const openReports = listReportsForAdmin(db, admin.id, "new").slice(0, 4);
  const activities = listAdminActivities(db, admin.id);
  const activeChats = activities
    .filter((activity) => activity.messagesCount > 0)
    .sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""))
    .slice(0, 4);

  const cards = [
    {
      href: "/admin/users",
      label: "Пользователи",
      value: stats.usersCount,
      hint: `+${stats.newUsers7d} за последние 7 дней`,
      icon: Users,
    },
    {
      href: "/admin/activities",
      label: "Предстоящие активности",
      value: stats.upcomingActivities,
      hint: stats.hiddenActivities > 0 ? `скрыто: ${stats.hiddenActivities}` : "в афише сейчас",
      icon: CalendarDays,
    },
    {
      href: "/admin/reports",
      label: "Открытые жалобы",
      value: stats.openReports,
      hint: `закрыто: ${stats.closedReports}`,
      icon: Flag,
      accent: stats.openReports > 0,
    },
    {
      href: "/admin/chats",
      label: "Сообщений в чатах",
      value: stats.totalMessages,
      hint: `закрытых чатов: ${stats.closedChats}`,
      icon: MessageCircle,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-extrabold text-ink">Обзор платформы</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Короткая сводка: сколько людей, встреч, жалоб и сообщений сейчас на платформе. Отсюда
          можно перейти в нужный раздел админки.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="card group flex flex-col gap-3 p-4 no-underline transition hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-muted">
                  {card.label}
                </span>
                <span
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: card.accent ? "var(--danger-soft, var(--surface-2))" : "var(--surface-2)",
                    color: card.accent ? "var(--danger, var(--ink))" : "var(--muted)",
                  }}
                >
                  <Icon size={17} aria-hidden="true" />
                </span>
              </div>
              <p className="text-3xl font-extrabold leading-none text-ink">{card.value}</p>
              <p className="text-xs text-muted">{card.hint}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-ink">
              <ScrollText size={19} className="text-accent" aria-hidden="true" />
              Последние действия
            </h3>
            <Link
              href="/admin/audit"
              className="inline-flex items-center gap-1 text-sm font-semibold text-accent no-underline hover:underline"
            >
              Весь журнал
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <p className="mt-4 text-sm leading-relaxed text-muted">
              Журнал пока пуст. Здесь появятся входы, регистрации, создание встреч, жалобы и
              действия администраторов.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {recentLogs.map((entry) => (
                <li
                  key={entry.id}
                  className="border-b pb-3 last:border-b-0 last:pb-0"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-neutral">{entry.actionLabel}</span>
                    <span className="text-xs text-muted">{formatShortDate(entry.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">{entry.summary}</p>
                  {(entry.actorName || entry.actorEmail) && (
                    <p className="mt-0.5 text-xs text-muted">
                      {entry.actorName || "Без имени"}
                      {entry.actorEmail ? ` · ${entry.actorEmail}` : ""}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                <ShieldCheck size={19} className="text-accent" aria-hidden="true" />
                Новые жалобы
              </h3>
              <Link
                href="/admin/reports"
                className="inline-flex items-center gap-1 text-sm font-semibold text-accent no-underline hover:underline"
              >
                Все жалобы
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            {openReports.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Новых жалоб нет — очередь разобрана.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {openReports.map((report) => (
                  <li key={report.id} className="text-sm leading-relaxed">
                    <p className="font-semibold text-ink">
                      {report.target.type === "activity"
                        ? `${ACTIVITY_KIND_META[report.target.kind].label}: ${report.target.title}`
                        : `Пользователь: ${report.target.displayName || report.target.email}`}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {REPORT_REASON_LABELS[report.reason]} · от{" "}
                      {report.reporter.displayName || report.reporter.email} ·{" "}
                      {formatShortDate(report.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                <Lock size={19} className="text-accent" aria-hidden="true" />
                Активные чаты
              </h3>
              <Link
                href="/admin/chats"
                className="inline-flex items-center gap-1 text-sm font-semibold text-accent no-underline hover:underline"
              >
                Все чаты
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            {activeChats.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-muted">
                В чатах пока нет сообщений.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {activeChats.map((activity) => (
                  <li key={activity.id} className="flex items-start justify-between gap-3 text-sm">
                    <Link
                      href={`/admin/chats/${activity.id}`}
                      className="min-w-0 font-semibold text-ink no-underline hover:underline"
                    >
                      {activity.title}
                      <span className="block text-xs font-normal text-muted">
                        {activity.messagesCount} сообщ. ·{" "}
                        {activity.lastMessageAt ? formatShortDate(activity.lastMessageAt) : "—"}
                      </span>
                    </Link>
                    {activity.chatClosedAt && (
                      <span className="badge badge-warning shrink-0">Закрыт</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section>
        <h3 className="text-lg font-extrabold text-ink">Возможности администратора</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/admin/reports" className="card p-4 no-underline">
            <p className="font-bold text-ink">Жалобы</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Разбирайте жалобы, скрывайте активности и блокируйте пользователей.
            </p>
          </Link>
          <Link href="/admin/users" className="card p-4 no-underline">
            <p className="font-bold text-ink">Пользователи</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Подтверждайте организаторов, блокируйте аккаунты и завершайте их сессии.
            </p>
          </Link>
          <Link href="/admin/activities" className="card p-4 no-underline">
            <p className="font-bold text-ink">Встречи и события</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Смотрите все активности, скрывайте и возвращайте их в афишу.
            </p>
          </Link>
          <Link href="/admin/chats" className="card p-4 no-underline">
            <p className="font-bold text-ink">Чаты</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Читайте обсуждения в любых встречах, удаляйте сообщения и закрывайте чаты.
            </p>
          </Link>
          <Link href="/admin/audit" className="card p-4 no-underline">
            <p className="font-bold text-ink">Журнал действий</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              История входов, встреч, жалоб и действий администраторов с фильтрами.
            </p>
          </Link>
          <div className="card p-4" style={{ background: "var(--surface-2)" }}>
            <p className="flex items-center gap-1.5 font-bold text-ink">
              <EyeOff size={16} aria-hidden="true" />
              Жалобы и модерация
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Закрытие чата останавливает новые сообщения, но история остаётся доступной
              администратору в этом разделе.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
