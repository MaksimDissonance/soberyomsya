import type { Metadata } from "next";
import Link from "next/link";
import { Lock, MessageCircle, Search, Unlock } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { listAdminActivities } from "@/lib/admin/service";
import { ACTIVITY_KIND_META } from "@/lib/constants";
import { formatShortDate } from "@/lib/time";
import { firstParam } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminChatToggleButton } from "@/components/forms/admin-forms";

export const metadata: Metadata = { title: "Чаты" };

type ChatFilter = "all" | "open" | "closed" | "with-messages";

const FILTERS: Array<{ value: ChatFilter; label: string }> = [
  { value: "all", label: "Все" },
  { value: "with-messages", label: "С сообщениями" },
  { value: "open", label: "Открытые" },
  { value: "closed", label: "Закрытые" },
];

function resolveFilter(raw: string | undefined): ChatFilter {
  if (raw === "open" || raw === "closed" || raw === "with-messages") return raw;
  return "all";
}

function chatsHref(filter: ChatFilter, query: string): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("filter", filter);
  if (query) params.set("q", query);
  const qs = params.toString();
  return qs ? `/admin/chats?${qs}` : "/admin/chats";
}

export default async function AdminChatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdminPage();
  const params = await searchParams;
  const query = firstParam(params.q)?.trim() ?? "";
  const activeFilter = resolveFilter(firstParam(params.filter));
  const allActivities = listAdminActivities(getDb(), admin.id, query || null);

  const counts: Record<ChatFilter, number> = {
    all: allActivities.length,
    "with-messages": allActivities.filter((activity) => activity.messagesCount > 0).length,
    open: allActivities.filter((activity) => !activity.chatClosedAt).length,
    closed: allActivities.filter((activity) => Boolean(activity.chatClosedAt)).length,
  };

  const activities = allActivities.filter((activity) => {
    if (activeFilter === "open") return !activity.chatClosedAt;
    if (activeFilter === "closed") return Boolean(activity.chatClosedAt);
    if (activeFilter === "with-messages") return activity.messagesCount > 0;
    return true;
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-ink">Чаты встреч и событий</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Администратор видит обсуждение в любой встрече или событии — даже без участия в нём.
          Откройте чат, чтобы прочитать все сообщения, удалить нарушающие правила и закрыть или
          снова открыть обсуждение.
        </p>
      </div>

      <form action="/admin/chats" method="get" className="flex flex-wrap items-center gap-2">
        {activeFilter !== "all" && (
          <input type="hidden" name="filter" value={activeFilter} />
        )}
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
          <Link href={chatsHref(activeFilter, "")} className="btn btn-ghost btn-sm no-underline">
            Сбросить
          </Link>
        )}
      </form>

      <div className="chip-scroll" role="tablist" aria-label="Фильтр чатов">
        {FILTERS.map((filter) => {
          const active = activeFilter === filter.value;
          return (
            <Link
              key={filter.value}
              href={chatsHref(filter.value, query)}
              role="tab"
              aria-selected={active}
              className="chip no-underline"
              style={
                active
                  ? { background: "var(--ink)", color: "var(--bg)", minHeight: 40, paddingInline: 14 }
                  : { minHeight: 40, paddingInline: 14 }
              }
            >
              {filter.label}
              <span
                className="ml-0.5 rounded-full px-1.5 py-0.5 text-[0.68rem] font-bold"
                style={{
                  background: active ? "var(--accent)" : "var(--surface)",
                  color: active ? "var(--accent-ink)" : "var(--muted)",
                }}
              >
                {counts[filter.value]}
              </span>
            </Link>
          );
        })}
      </div>

      {activities.length === 0 ? (
        <EmptyState
          icon={<MessageCircle size={23} />}
          title={query ? "Ничего не найдено" : "Чатов пока нет"}
          description={
            query
              ? "Попробуйте изменить запрос или выбрать другой фильтр."
              : "Когда появятся встречи и события, их чаты можно будет открыть здесь."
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
                    {activity.chatClosedAt ? (
                      <span className="badge badge-warning">
                        <Lock size={11} aria-hidden="true" />
                        Чат закрыт
                      </span>
                    ) : (
                      <span className="badge badge-success">
                        <Unlock size={11} aria-hidden="true" />
                        Чат открыт
                      </span>
                    )}
                    {activity.hiddenAt && (
                      <span className="badge badge-danger">Скрыто из афиши</span>
                    )}
                  </div>
                  <h3 className="text-lg font-extrabold leading-snug text-ink">
                    <Link
                      href={`/admin/chats/${activity.id}`}
                      className="text-ink no-underline hover:underline"
                    >
                      {activity.title}
                    </Link>
                  </h3>
                  <p className="text-sm text-muted">
                    Организатор: {activity.organizer.displayName || "Без имени"} ·{" "}
                    {activity.organizer.email}
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    Сообщений: {activity.messagesCount} · участников:{" "}
                    {activity.participantsCount} · старт {formatShortDate(activity.startsAt)}
                    {activity.lastMessageAt
                      ? ` · последнее сообщение ${formatShortDate(activity.lastMessageAt)}`
                      : " · сообщений ещё нет"}
                  </p>
                  {activity.chatClosedAt && (
                    <p className="text-xs text-muted">
                      Закрыт {formatShortDate(activity.chatClosedAt)}. История доступна здесь,
                      участники могут только читать.
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-start gap-2 lg:max-w-xs lg:justify-end">
                  <Link
                    href={`/admin/chats/${activity.id}`}
                    className="btn btn-dark btn-sm no-underline"
                  >
                    <MessageCircle size={14} aria-hidden="true" />
                    Открыть чат
                  </Link>
                  <AdminChatToggleButton
                    activityId={activity.id}
                    closed={Boolean(activity.chatClosedAt)}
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
