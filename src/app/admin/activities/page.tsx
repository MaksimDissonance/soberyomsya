import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Lock, Search, Unlock } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { listAdminActivities } from "@/lib/admin/service";
import { ACTIVITY_KIND_META, CATEGORY_LABELS } from "@/lib/constants";
import { formatShortDate } from "@/lib/time";
import { firstParam } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import {
  AdminActivityHiddenButton,
  AdminChatToggleButton,
} from "@/components/forms/admin-forms";

export const metadata: Metadata = { title: "Встречи и события" };

export default async function AdminActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdminPage();
  const params = await searchParams;
  const query = firstParam(params.q)?.trim() ?? "";
  const activities = listAdminActivities(getDb(), admin.id, query || null);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-ink">Встречи и события</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Все активности платформы, включая скрытые, отменённые и прошедшие. Отсюда можно скрыть
          активность из афиши, вернуть её обратно или открыть чат для модерации.
        </p>
      </div>

      <form action="/admin/activities" method="get" className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1 sm:max-w-md">
          <span className="sr-only">Поиск по названию или организатору</span>
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Название, организатор или email"
            className="input w-full pl-9"
          />
        </label>
        <button type="submit" className="btn btn-dark btn-sm">
          Найти
        </button>
        {query && (
          <Link href="/admin/activities" className="btn btn-ghost btn-sm no-underline">
            Сбросить
          </Link>
        )}
      </form>

      {query && (
        <p className="text-sm text-muted">
          По запросу «{query}» найдено: {activities.length}
        </p>
      )}

      {activities.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={23} />}
          title={query ? "Ничего не найдено" : "Активностей пока нет"}
          description={
            query
              ? "Попробуйте изменить запрос или сбросить фильтр."
              : "Как только пользователи создадут встречи или события, они появятся здесь."
          }
        />
      ) : (
        <div className="space-y-3">
          {activities.map((activity) => (
            <article key={activity.id} className="card p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge badge-neutral">
                      {ACTIVITY_KIND_META[activity.kind].label}
                    </span>
                    <span className="badge badge-accent">{CATEGORY_LABELS[activity.category]}</span>
                    {activity.status === "cancelled" && (
                      <span className="badge badge-neutral">Отменено</span>
                    )}
                    {activity.hiddenAt && (
                      <span className="badge badge-danger">Скрыто из афиши</span>
                    )}
                    {activity.chatClosedAt && (
                      <span className="badge badge-warning">
                        <Lock size={11} aria-hidden="true" />
                        Чат закрыт
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-extrabold leading-snug text-ink">
                    <Link
                      href={`/activities/${activity.id}`}
                      className="text-ink no-underline hover:underline"
                    >
                      {activity.title}
                    </Link>
                  </h3>
                  <p className="text-sm text-muted">
                    Организатор:{" "}
                    <Link
                      href={`/users/${activity.organizer.id}`}
                      className="font-semibold text-ink no-underline hover:underline"
                    >
                      {activity.organizer.displayName || "Без имени"}
                    </Link>
                    {activity.organizer.bannedAt && (
                      <span className="badge badge-danger ml-1.5">Забанен</span>
                    )}
                    <span className="break-all"> · {activity.organizer.email}</span>
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    Старт: {formatShortDate(activity.startsAt)} · {activity.city}, {activity.place}
                    {" · "}участников: {activity.participantsCount} · сообщений:{" "}
                    {activity.messagesCount}
                    {activity.lastMessageAt
                      ? ` · последнее ${formatShortDate(activity.lastMessageAt)}`
                      : ""}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-start gap-2 lg:max-w-md lg:justify-end">
                  <Link
                    href={`/admin/chats/${activity.id}`}
                    className="btn btn-dark btn-sm no-underline"
                  >
                    {activity.messagesCount > 0 ? (
                      <>
                        <Lock size={14} aria-hidden="true" />
                        Чат и модерация
                      </>
                    ) : (
                      <>
                        <Unlock size={14} aria-hidden="true" />
                        Открыть чат
                      </>
                    )}
                  </Link>
                  <AdminChatToggleButton
                    activityId={activity.id}
                    closed={Boolean(activity.chatClosedAt)}
                  />
                  <AdminActivityHiddenButton
                    activityId={activity.id}
                    hidden={Boolean(activity.hiddenAt)}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
