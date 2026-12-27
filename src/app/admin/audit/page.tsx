import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ScrollText, Search } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { listAuditActionOptions, listAuditLogs } from "@/lib/audit/service";
import { formatShortDate } from "@/lib/time";
import { firstParam } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Журнал действий" };

const PAGE_SIZE = 50;

function buildAuditHref(params: {
  action?: string;
  q?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.action) sp.set("action", params.action);
  if (params.q) sp.set("q", params.q);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/audit?${qs}` : "/admin/audit";
}

function targetLabel(targetType: string): string | null {
  switch (targetType) {
    case "user":
      return "Пользователь";
    case "activity":
      return "Активность";
    case "report":
      return "Жалоба";
    case "message":
      return "Сообщение";
    default:
      return null;
  }
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const query = firstParam(params.q)?.trim() ?? "";
  const rawAction = firstParam(params.action)?.trim() ?? "";
  const db = getDb();
  const actions = listAuditActionOptions(db);
  const action = actions.some((item) => item.action === rawAction) ? rawAction : "";
  const rawPage = Number(firstParam(params.page) ?? "1");
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;

  const first = listAuditLogs(db, { action: action || null, query: query || null, limit: PAGE_SIZE, offset: 0 });
  const totalPages = Math.max(1, Math.ceil(first.total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const result =
    page === 1
      ? first
      : listAuditLogs(db, {
          action: action || null,
          query: query || null,
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-ink">Журнал действий</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          История того, что происходит на платформе: регистрации и входы, создание встреч,
          присоединения, жалобы, баны и действия администраторов. Записи хранятся в базе и
          доступны только администраторам.
        </p>
      </div>

      <form action="/admin/audit" method="get" className="flex flex-wrap items-center gap-2">
        {action && <input type="hidden" name="action" value={action} />}
        <label className="relative min-w-0 flex-1 sm:max-w-md">
          <span className="sr-only">Поиск по журналу</span>
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Имя, email, действие, текст"
            className="input w-full pl-9"
          />
        </label>
        <button type="submit" className="btn btn-dark btn-sm">
          Найти
        </button>
        {(query || action) && (
          <Link href="/admin/audit" className="btn btn-ghost btn-sm no-underline">
            Сбросить всё
          </Link>
        )}
      </form>

      <div className="chip-scroll" role="tablist" aria-label="Фильтр по действиям">
        <Link
          href={buildAuditHref({ q: query })}
          role="tab"
          aria-selected={!action}
          className="chip no-underline"
          style={
            !action
              ? { background: "var(--ink)", color: "var(--bg)", minHeight: 40, paddingInline: 14 }
              : { minHeight: 40, paddingInline: 14 }
          }
        >
          Все действия
          <span
            className="ml-0.5 rounded-full px-1.5 py-0.5 text-[0.68rem] font-bold"
            style={{
              background: !action ? "var(--accent)" : "var(--surface)",
              color: !action ? "var(--accent-ink)" : "var(--muted)",
            }}
          >
            {actions.reduce((sum, item) => sum + item.count, 0)}
          </span>
        </Link>
        {actions.map((item) => {
          const active = action === item.action;
          return (
            <Link
              key={item.action}
              href={buildAuditHref({ action: item.action, q: query })}
              role="tab"
              aria-selected={active}
              className="chip no-underline"
              style={
                active
                  ? { background: "var(--ink)", color: "var(--bg)", minHeight: 40, paddingInline: 14 }
                  : { minHeight: 40, paddingInline: 14 }
              }
            >
              {item.label}
              <span
                className="ml-0.5 rounded-full px-1.5 py-0.5 text-[0.68rem] font-bold"
                style={{
                  background: active ? "var(--accent)" : "var(--surface)",
                  color: active ? "var(--accent-ink)" : "var(--muted)",
                }}
              >
                {item.count}
              </span>
            </Link>
          );
        })}
      </div>

      {query || action ? (
        <p className="text-sm text-muted">
          Найдено записей: {result.total}
          {query ? ` по запросу «${query}»` : ""}
          {action ? ` · фильтр: ${actions.find((item) => item.action === action)?.label ?? action}` : ""}
        </p>
      ) : (
        <p className="text-sm text-muted">Всего записей: {result.total}</p>
      )}

      {result.items.length === 0 ? (
        <EmptyState
          icon={<ScrollText size={23} />}
          title={
            query || action || page > 1
              ? "В журнале ничего не найдено"
              : "Журнал пока пуст"
          }
          description="Действия пользователей и администраторов появятся здесь автоматически."
        />
      ) : (
        <ol className="space-y-2">
          {result.items.map((entry) => {
            const target = targetLabel(entry.targetType);
            return (
              <li key={entry.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-accent">{entry.actionLabel}</span>
                  <span className="text-xs text-muted">{formatShortDate(entry.createdAt)}</span>
                  {target && entry.targetId && (
                    <span className="text-xs text-muted">
                      · {target}: <span className="font-mono">{entry.targetId.slice(0, 12)}</span>
                    </span>
                  )}
                  <span className="ml-auto text-xs text-muted">#{entry.id}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink">{entry.summary}</p>
                {(entry.actorName || entry.actorEmail) && (
                  <p className="mt-1 text-xs text-muted">
                    Кто: {entry.actorName || "Без имени"}
                    {entry.actorEmail ? ` · ${entry.actorEmail}` : ""}
                    {entry.actorId ? (
                      <>
                        {" · "}
                        <Link
                          href={`/users/${entry.actorId}`}
                          className="text-accent no-underline hover:underline"
                        >
                          профиль
                        </Link>
                      </>
                    ) : (
                      " · система"
                    )}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {totalPages > 1 && (
        <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Страницы журнала">
          {page > 1 ? (
            <Link
              href={buildAuditHref({ action, q: query, page: page - 1 })}
              className="btn btn-outline btn-sm no-underline"
            >
              <ChevronLeft size={15} aria-hidden="true" />
              Новее
            </Link>
          ) : (
            <button type="button" className="btn btn-outline btn-sm" disabled>
              <ChevronLeft size={15} aria-hidden="true" />
              Новее
            </button>
          )}
          <span className="text-sm text-muted">
            Страница {page} из {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={buildAuditHref({ action, q: query, page: page + 1 })}
              className="btn btn-outline btn-sm no-underline"
            >
              Старше
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          ) : (
            <button type="button" className="btn btn-outline btn-sm" disabled>
              Старше
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
