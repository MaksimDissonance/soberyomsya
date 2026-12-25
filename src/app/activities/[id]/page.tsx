import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ExternalLink,
  Flag,
  Lock,
  MapPin,
  MessageCircle,
  Users,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { getActivityDetails } from "@/lib/activities/service";
import { listRecentMessages } from "@/lib/chat/service";
import {
  ACTIVITY_KIND_META,
  CATEGORY_LABELS,
  getActivityNotice,
} from "@/lib/constants";
import { formatFullDate, getAppTimezone } from "@/lib/time";
import { firstParam, goingLabel } from "@/lib/utils";
import type { ActivityDetails } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { CategoryIcon } from "@/components/ui/category-icon";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { SeatBar } from "@/components/ui/progress-ring";
import { ActivityActionCard, MobileActionBar } from "@/components/activity/action-panels";
import { OrganizerControls } from "@/components/forms/activity-actions";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ReportForm } from "@/components/forms/report-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const details = getActivityDetails(getDb(), id, null, new Date());
  return { title: details?.title ?? "Встреча или событие" };
}

function relevantNotice(details: ActivityDetails, code: string | undefined): string | null {
  if (!code) return null;
  if (code === "cancelled" && !details.isCancelled) return null;
  if (code === "joined" && !details.viewer.isParticipant) return null;
  if ((code === "left" || code === "transferred") && details.viewer.isParticipant) return null;
  if (code === "created" && !(details.viewer.isOrganizer && details.viewer.isParticipant)) return null;
  return getActivityNotice(details.kind, code);
}

export default async function ActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await getCurrentUser();
  const db = getDb();
  const now = new Date();
  const details = getActivityDetails(db, id, user?.id ?? null, now);
  if (!details) notFound();

  const meta = ACTIVITY_KIND_META[details.kind];
  const noticeCode = firstParam(query.notice);
  const notice = relevantNotice(details, noticeCode);
  const nextPath = `/activities/${details.id}`;
  const loginHref = `/login?next=${encodeURIComponent(nextPath)}`;
  const signupHref = `/signup?next=${encodeURIComponent(nextPath)}`;
  const otherParticipants = details.participants.filter((participant) => !participant.isOrganizer);
  const isParticipantWithChat = Boolean(
    user && details.viewer.isParticipant && !details.isHidden,
  );
  const messages = isParticipantWithChat
    ? listRecentMessages(db, user!.id, details.id, now)
    : [];
  const canReport = Boolean(
    user &&
      user.displayName.trim() &&
      !details.viewer.isOrganizer &&
      user.role !== "admin" &&
      !details.isCancelled,
  );
  const max = details.maxParticipants;
  const noun = details.kind === "meetup" ? "встречу" : "событие";

  return (
    <div className="container-page pb-36 pt-6 sm:pt-8 lg:pb-16">
      <Link
        href="/#meetings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        К афише
      </Link>

      <div className="mt-4 space-y-3">
        {notice && (
          <NoticeBanner tone={noticeCode === "cancelled" ? "warning" : "success"}>
            {notice}
          </NoticeBanner>
        )}
        {details.isHidden && (
          <NoticeBanner tone="warning">
            Активность скрыта модератором и не показывается в афише. Страница доступна только
            администраторам.
          </NoticeBanner>
        )}
        {details.organizerBanned && !details.isHidden && (
          <NoticeBanner tone="warning">
            Организатор заблокирован. Активность не показывается в афише и недоступна пользователям.
          </NoticeBanner>
        )}
        {details.isCancelled && <NoticeBanner tone="warning">{meta.cancelledNote}</NoticeBanner>}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0 space-y-6">
          <header>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-accent">
                <CategoryIcon category={details.category} size={14} />
                {CATEGORY_LABELS[details.category]}
              </span>
              <span className="chip">{meta.label}</span>
              {details.isCancelled && (
                <span className="badge badge-danger">
                  {details.kind === "meetup" ? "Отменена" : "Отменено"}
                </span>
              )}
              {details.isFinished && !details.isCancelled && (
                <span className="badge badge-neutral">
                  {details.kind === "meetup" ? "Завершена" : "Завершено"}
                </span>
              )}
            </div>

            <h1 className="mt-4 text-3xl font-extrabold leading-[1.08] text-ink sm:text-4xl lg:text-[2.75rem]">
              {details.title}
            </h1>

            <div className="mt-5 grid gap-3.5 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <CalendarDays size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">{formatFullDate(details.startsAt)}</p>
                  <p className="mt-0.5 text-muted">Время по часовому поясу {getAppTimezone()}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">
                    {details.city}, {details.place}
                  </p>
                  <p className="mt-0.5 text-muted">Общественное место</p>
                </div>
              </div>
            </div>

            {details.sourceUrl && (
              <p className="mt-4">
                <a
                  href={details.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent no-underline hover:underline"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  Страница события или билеты
                </a>
              </p>
            )}

            <div className="mt-5">
              <Link
                href={`/users/${details.organizer.id}`}
                className="inline-flex items-center gap-2.5 text-sm font-semibold text-ink no-underline hover:underline"
              >
                <Avatar
                  name={details.organizer.displayName}
                  avatarConfig={details.organizer.avatarConfig}
                  seed={details.organizer.id}
                  size={36}
                />
                <span>
                  {meta.organizerLabel}: {details.organizer.displayName}
                </span>
              </Link>
            </div>
          </header>

          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-extrabold text-ink">
              О {details.kind === "meetup" ? "встрече" : "событии"}
            </h2>
            <p className="prose-description mt-3 text-[0.98rem]">{details.description}</p>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                  <Users size={19} className="text-accent" aria-hidden="true" />
                  Участники
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {max !== null
                    ? `${details.participantsCount} из ${max} идут`
                    : goingLabel(details.participantsCount)}
                </p>
              </div>
              {max !== null && (
                <div className="w-40 sm:w-56">
                  <SeatBar count={details.participantsCount} max={max} />
                </div>
              )}
            </div>

            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {details.participants.map((participant) => (
                <li
                  key={participant.id}
                  className="flex items-center gap-2.5 rounded-[var(--radius-control)] border p-2.5"
                  style={{ borderColor: "var(--border)" }}
                >
                  <Link
                    href={`/users/${participant.id}`}
                    className="shrink-0 rounded-full no-underline"
                    aria-label={`Профиль: ${participant.displayName}`}
                  >
                    <Avatar
                      name={participant.displayName}
                      avatarConfig={participant.avatarConfig}
                      seed={participant.id}
                      size={36}
                    />
                  </Link>
                  <div className="min-w-0">
                    <Link
                      href={`/users/${participant.id}`}
                      className="block truncate text-sm font-semibold text-ink no-underline hover:underline"
                    >
                      {participant.displayName}
                      {user && participant.id === user.id ? " (вы)" : ""}
                    </Link>
                    {participant.isOrganizer && (
                      <span className="badge badge-accent mt-1">{meta.organizerLabel}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {details.viewer.isOrganizer && details.viewer.canCancel && (
            <section id="manage" className="card scroll-mt-24 p-5 sm:p-6 lg:hidden">
              <h2 className="text-lg font-extrabold text-ink">Управление</h2>
              <p className="mt-1 text-sm text-muted">
                Передайте роль другому участнику или отмените активность, пока она не началась.
              </p>
              <div className="mt-4">
                <OrganizerControls
                  activityId={details.id}
                  kind={details.kind}
                  otherParticipants={otherParticipants}
                />
              </div>
            </section>
          )}

          <section id="chat" className="card scroll-mt-24 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                <MessageCircle size={19} className="text-accent" aria-hidden="true" />
                Обсуждение
              </h2>
              <span className="badge badge-neutral">
                <Lock size={12} aria-hidden="true" />
                только для участников
              </span>
            </div>

            <div className="mt-4">
              {isParticipantWithChat && user ? (
                <ChatPanel
                  activityId={details.id}
                  currentUserId={user.id}
                  initialMessages={messages}
                  initialReadOnlyReason={
                    details.isCancelled ? "cancelled" : details.viewer.canPost ? null : "blocked"
                  }
                />
              ) : details.isHidden ? (
                <p className="text-sm leading-relaxed text-muted">
                  Обсуждение скрытой активности недоступно.
                </p>
              ) : (
                <div
                  className="rounded-[var(--radius-control)] border border-dashed p-5 text-sm leading-relaxed text-muted"
                  style={{ borderColor: "var(--border)" }}
                >
                  {!user ? (
                    <>
                      <p>
                        Обсуждение доступно только участникам. Войдите и присоединитесь к {noun},
                        чтобы читать и писать.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link href={loginHref} className="btn btn-primary btn-sm">
                          Войти
                        </Link>
                        <Link href={signupHref} className="btn btn-outline btn-sm">
                          Создать аккаунт
                        </Link>
                      </div>
                    </>
                  ) : (
                    <p>
                      Обсуждение доступно только участникам. Присоединитесь, чтобы читать и писать
                      в чате.
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          <section>
            {!user ? (
              <p className="text-sm text-muted">
                Заметили проблему?{" "}
                <Link href={loginHref} className="font-semibold text-accent no-underline hover:underline">
                  Войдите
                </Link>
                , чтобы пожаловаться на {noun}.
              </p>
            ) : canReport ? (
              details.viewer.hasReported ? (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Flag size={15} aria-hidden="true" />
                  Вы уже отправляли жалобу на эту {noun}. Спасибо, мы проверим.
                </p>
              ) : (
                <details className="report-details">
                  <summary>
                    <Flag size={15} aria-hidden="true" />
                    Пожаловаться на {noun}
                  </summary>
                  <div className="card max-w-xl p-4">
                    <ReportForm targetType="activity" targetId={details.id} next={nextPath} />
                  </div>
                </details>
              )
            ) : null}
          </section>
        </div>

        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <ActivityActionCard details={details} user={user} />
        </aside>
      </div>

      <MobileActionBar details={details} user={user} />
    </div>
  );
}
