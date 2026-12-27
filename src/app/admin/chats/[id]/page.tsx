import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ExternalLink,
  Lock,
  MessageCircle,
  Users,
} from "lucide-react";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { getAdminActivity } from "@/lib/admin/service";
import { listAdminChatMessages } from "@/lib/chat/service";
import { ACTIVITY_KIND_META } from "@/lib/constants";
import { formatShortDate } from "@/lib/time";
import { Avatar } from "@/components/ui/avatar";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { EmptyState } from "@/components/ui/empty-state";
import {
  AdminActivityHiddenButton,
  AdminChatToggleButton,
  AdminDeleteMessageButton,
} from "@/components/forms/admin-forms";

export const metadata: Metadata = { title: "Чат в админке" };

export default async function AdminChatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = await requireAdminPage();
  const db = getDb();
  const activity = getAdminActivity(db, admin.id, id);
  if (!activity) notFound();

  const now = new Date();
  const messages = listAdminChatMessages(db, admin.id, id, now, 500);
  const isChatClosed = Boolean(activity.chatClosedAt);

  return (
    <div className="space-y-5">
      <Link
        href="/admin/chats"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Ко всем чатам
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="badge badge-neutral">
              {ACTIVITY_KIND_META[activity.kind].label}
            </span>
            {activity.status === "cancelled" && (
              <span className="badge badge-neutral">Отменено</span>
            )}
            {activity.hiddenAt && (
              <span className="badge badge-danger">Скрыто из афиши</span>
            )}
            {isChatClosed ? (
              <span className="badge badge-warning">
                <Lock size={11} aria-hidden="true" />
                Чат закрыт
              </span>
            ) : (
              <span className="badge badge-success">Чат открыт</span>
            )}
          </div>
          <h2 className="mt-2 text-2xl font-extrabold leading-tight text-ink">
            {activity.title}
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Организатор:{" "}
            <Link
              href={`/users/${activity.organizer.id}`}
              className="font-semibold text-ink no-underline hover:underline"
            >
              {activity.organizer.displayName || "Без имени"}
            </Link>{" "}
            · {activity.organizer.email}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={13} aria-hidden="true" />
              {formatShortDate(activity.startsAt)} · {activity.city}, {activity.place}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users size={13} aria-hidden="true" />
              участников: {activity.participantsCount}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle size={13} aria-hidden="true" />
              сообщений: {activity.messagesCount}
            </span>
          </div>
        </div>

        <Link
          href={`/activities/${activity.id}`}
          className="btn btn-outline btn-sm no-underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={14} aria-hidden="true" />
          Страница активности
        </Link>
      </div>

      <div className="card flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-ink">Модерация чата</h3>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
              Закрытый чат остаётся видимым участникам для чтения, но отправлять новые сообщения
              нельзя. Администратор может открыть чат снова в любой момент.
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            <AdminChatToggleButton activityId={activity.id} closed={isChatClosed} />
            <AdminActivityHiddenButton
              activityId={activity.id}
              hidden={Boolean(activity.hiddenAt)}
            />
          </div>
        </div>
        {isChatClosed && activity.chatClosedAt && (
          <NoticeBanner tone="warning">
            Чат закрыт {formatShortDate(activity.chatClosedAt)}. Участники могут только читать
            историю. Удалять отдельные сообщения администратор может и при закрытом чате.
          </NoticeBanner>
        )}
      </div>

      <section
        className="card p-4 sm:p-5"
        aria-label="Сообщения чата"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-ink">
            <MessageCircle size={19} className="text-accent" aria-hidden="true" />
            Сообщения
          </h3>
          <span className="text-xs text-muted">
            {messages.length === 0
              ? "пока пусто"
              : `показано ${messages.length} из ${activity.messagesCount}`}
          </span>
        </div>

        {messages.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={<MessageCircle size={22} />}
            title="Сообщений пока нет"
            description="Как только участники начнут переписку, все сообщения появятся здесь."
          />
        ) : (
          <ol className="mt-4 space-y-3">
            {messages.map((message) => (
              <li
                key={message.id}
                className="rounded-[var(--radius-control)] border p-3"
                style={{ borderColor: "var(--border)", background: "var(--surface)" }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Avatar
                      name={message.author.displayName}
                      avatarConfig={message.author.avatarConfig}
                      avatarImage={message.author.avatarImage}
                      seed={message.author.id}
                      size={34}
                    />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <Link
                          href={`/users/${message.author.id}`}
                          className="font-bold text-ink no-underline hover:underline"
                        >
                          {message.author.displayName || "Без имени"}
                        </Link>
                        <span className="text-xs text-muted">
                          {formatShortDate(message.createdAt)}
                        </span>
                        <span className="text-[0.68rem] text-muted">#{message.id}</span>
                      </p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                        {message.body}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <AdminDeleteMessageButton messageId={message.id} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
