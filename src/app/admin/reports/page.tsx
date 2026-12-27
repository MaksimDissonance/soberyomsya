import type { Metadata } from "next";
import Link from "next/link";
import { Flag, ShieldCheck } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { listReportsForAdmin } from "@/lib/admin/service";
import {
  ACTIVITY_KIND_META,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_STATUS_VALUES,
  type ReportStatus,
} from "@/lib/constants";
import { formatShortDate } from "@/lib/time";
import { firstParam } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { ReportAdminActions } from "@/components/forms/admin-forms";

export const metadata: Metadata = { title: "Жалобы" };

type StatusTab = ReportStatus | "all";

const STATUS_TABS: Array<{ value: StatusTab; label: string }> = [
  { value: "new", label: "Новые" },
  { value: "reviewed", label: "Рассмотренные" },
  { value: "dismissed", label: "Отклонённые" },
  { value: "all", label: "Все" },
];

function resolveStatusTab(raw: string | undefined): StatusTab {
  if (raw === "all") return "all";
  if (raw && (REPORT_STATUS_VALUES as readonly string[]).includes(raw)) return raw as ReportStatus;
  return "new";
}

function statusBadgeClass(status: ReportStatus): string {
  if (status === "new") return "badge badge-warning";
  if (status === "reviewed") return "badge badge-success";
  return "badge badge-neutral";
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdminPage();
  const params = await searchParams;
  const activeStatus = resolveStatusTab(firstParam(params.status));
  const allReports = listReportsForAdmin(getDb(), admin.id, "all");
  const counts: Record<StatusTab, number> = {
    new: allReports.filter((report) => report.status === "new").length,
    reviewed: allReports.filter((report) => report.status === "reviewed").length,
    dismissed: allReports.filter((report) => report.status === "dismissed").length,
    all: allReports.length,
  };
  const reports =
    activeStatus === "all"
      ? allReports
      : allReports.filter((report) => report.status === activeStatus);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-ink">Жалобы пользователей</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Жалобы не удаляют контент автоматически. Отклоните необоснованную жалобу, скройте
          встречу или событие из афиши либо заблокируйте пользователя. Действия по цели закрывают
          все новые жалобы на неё.
        </p>
      </div>

      <div className="chip-scroll" role="tablist" aria-label="Статус жалоб">
        {STATUS_TABS.map((tab) => {
          const active = activeStatus === tab.value;
          return (
            <Link
              key={tab.value}
              href={`/admin/reports?status=${tab.value}`}
              role="tab"
              aria-selected={active}
              className="chip no-underline"
              style={
                active
                  ? { background: "var(--ink)", color: "var(--bg)", minHeight: 40, paddingInline: 14 }
                  : { minHeight: 40, paddingInline: 14 }
              }
            >
              {tab.label}
              <span
                className="ml-0.5 rounded-full px-1.5 py-0.5 text-[0.68rem] font-bold"
                style={{
                  background: active ? "var(--accent)" : "var(--surface)",
                  color: active ? "var(--accent-ink)" : "var(--muted)",
                }}
              >
                {counts[tab.value]}
              </span>
            </Link>
          );
        })}
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck size={23} />}
          title="Жалоб нет"
          description={
            activeStatus === "new"
              ? "Очередь новых жалоб пуста. Если пользователи пожалуются, они появятся здесь."
              : "В этой вкладке пока пусто."
          }
        />
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <article key={report.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={
                      report.reason === "spam"
                        ? "badge badge-neutral"
                        : "badge badge-danger"
                    }
                  >
                    <Flag size={12} aria-hidden="true" />
                    {REPORT_REASON_LABELS[report.reason]}
                  </span>
                  <span className={statusBadgeClass(report.status)}>
                    {REPORT_STATUS_LABELS[report.status]}
                  </span>
                  <span className="text-xs text-muted">{formatShortDate(report.createdAt)}</span>
                </div>
                <span className="text-xs text-muted">Жалоба #{report.id.slice(0, 8)}</span>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">От кого</p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    {report.reporter.displayName || "Без имени"}{" "}
                    <span className="font-normal text-muted">· {report.reporter.email}</span>
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">
                    На что или кого
                  </p>
                  {report.target.type === "activity" ? (
                    <>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        {ACTIVITY_KIND_META[report.target.kind].label}:{" "}
                        <Link
                          href={`/activities/${report.target.id}`}
                          className="text-accent no-underline hover:underline"
                        >
                          {report.target.title}
                        </Link>
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        Организатор: {report.target.organizerName} · старт{" "}
                        {formatShortDate(report.target.startsAt)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {report.target.hiddenAt && (
                          <span className="badge badge-neutral">Скрыто из афиши</span>
                        )}
                        {report.target.status === "cancelled" && (
                          <span className="badge badge-neutral">Отменено</span>
                        )}
                        {report.target.organizerBannedAt && (
                          <span className="badge badge-danger">Организатор забанен</span>
                        )}
                        <Link
                          href={`/admin/chats/${report.target.id}`}
                          className="text-xs font-semibold text-accent no-underline hover:underline"
                        >
                          Чат и модерация
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        <Link
                          href={`/users/${report.target.id}`}
                          className="text-accent no-underline hover:underline"
                        >
                          {report.target.displayName || "Без имени"}
                        </Link>{" "}
                        <span className="font-normal text-muted">· {report.target.email}</span>
                      </p>
                      {report.target.bannedAt && (
                        <div className="mt-2">
                          <span className="badge badge-danger">Заблокирован</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {report.comment && (
                <blockquote
                  className="mt-4 rounded-[var(--radius-control)] px-4 py-3 text-sm leading-relaxed text-ink"
                  style={{ background: "var(--surface-2)" }}
                >
                  «{report.comment}»
                </blockquote>
              )}

              <div
                className="mt-4 border-t pt-4"
                style={{ borderColor: "var(--border)" }}
              >
                <ReportAdminActions
                  reportId={report.id}
                  status={report.status}
                  targetType={report.target.type}
                  targetId={report.target.id}
                  targetHidden={
                    report.target.type === "activity" ? Boolean(report.target.hiddenAt) : false
                  }
                  targetBanned={
                    report.target.type === "user" ? Boolean(report.target.bannedAt) : false
                  }
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
