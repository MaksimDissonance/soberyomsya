import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BadgeCheck, CalendarX2, Flag } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { getActorById } from "@/lib/auth/actors";
import { getPublicProfile } from "@/lib/users/service";
import { formatMonthYear } from "@/lib/time";
import { Avatar } from "@/components/ui/avatar";
import { ActivityCard } from "@/components/activity/activity-card";
import { EmptyState } from "@/components/ui/empty-state";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { BlockUserButton } from "@/components/forms/block-buttons";
import { ReportForm } from "@/components/forms/report-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const actor = getActorById(getDb(), id);
  return {
    title: actor && !actor.banned_at && actor.display_name.trim() ? actor.display_name : "Профиль",
  };
}

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await getCurrentUser();
  const profile = getPublicProfile(getDb(), id, viewer?.id ?? null, new Date());
  if (!profile) notFound();
  if (profile.viewer.isSelf) redirect("/me");

  const nextPath = `/users/${profile.id}`;
  const viewerIsAdmin = profile.viewer.isAdmin;
  const viewerIncomplete = Boolean(viewer && !viewer.displayName.trim());
  const canInteract = Boolean(viewer && !viewerIncomplete && !viewerIsAdmin && !profile.bannedAt);

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href="/#meetings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        К афише
      </Link>

      {profile.bannedAt && (
        <NoticeBanner tone="warning" className="mt-4">
          Пользователь заблокирован администратором. Профиль и активности видны только в режиме
          администратора.
        </NoticeBanner>
      )}

      <section className="card mt-5 overflow-hidden">
        <div className="p-6 sm:p-8" style={{ background: "var(--hero-bg)" }}>
          <div className="flex flex-col items-start gap-5 sm:flex-row">
            <Avatar
              name={profile.displayName || "Пользователь"}
              avatarConfig={profile.avatarConfig}
              avatarImage={profile.avatarImage}
              seed={profile.id}
              size={96}
              ring
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-extrabold text-ink">
                  {profile.displayName || "Без имени"}
                </h1>
                {profile.role === "admin" && <span className="badge badge-accent">Администратор</span>}
                {profile.organizerStats.verified && (
                  <span className="badge badge-success">
                    <BadgeCheck size={13} aria-hidden="true" />
                    Проверенный организатор
                  </span>
                )}
                {profile.bannedAt && <span className="badge badge-danger">Заблокирован</span>}
              </div>
              <p className="mt-1 text-sm text-muted">
                С нами с {formatMonthYear(profile.createdAt)}
              </p>
              {(profile.organizerStats.hostedCount > 0 ||
                profile.organizerStats.markedCount > 0) && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {profile.organizerStats.hostedCount > 0 && (
                    <span className="chip">
                      Проведено встреч и событий: {profile.organizerStats.hostedCount}
                    </span>
                  )}
                  {profile.organizerStats.markedCount > 0 && (
                    <span className="chip">
                      Явка: {profile.organizerStats.showRate}% (пришло{" "}
                      {profile.organizerStats.attendedCount} из{" "}
                      {profile.organizerStats.markedCount} отмеченных)
                    </span>
                  )}
                </div>
              )}
              <p className="mt-4 max-w-2xl whitespace-pre-line text-[0.98rem] leading-relaxed text-ink">
                {profile.bio || "Пользователь пока не рассказал о себе."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section>
          <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">Организует сейчас</h2>
          <p className="mt-1 text-sm text-muted">Предстоящие встречи и события этого пользователя.</p>
          {profile.activities.length > 0 ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {profile.activities.map((activity) => (
                <ActivityCard key={activity.id} activity={activity} />
              ))}
            </div>
          ) : (
            <EmptyState
              className="mt-5"
              icon={<CalendarX2 size={23} />}
              title="Пока ничего не организует"
              description="Когда пользователь создаст встречу или добавит событие, они появятся здесь."
            />
          )}
        </section>

        <aside className="card space-y-5 p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-ink">Безопасность</h2>

          {!viewer && (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-muted">
                Чтобы пожаловаться на пользователя или заблокировать его, войдите в аккаунт.
              </p>
              <Link
                href={`/login?next=${encodeURIComponent(nextPath)}`}
                className="btn btn-primary btn-block"
              >
                Войти
              </Link>
            </div>
          )}

          {viewer && viewerIsAdmin && (
            <p className="text-sm leading-relaxed text-muted">
              Вы администратор. Жалобы на пользователей и баны доступны в{" "}
              <Link href="/admin/users" className="font-semibold text-accent no-underline hover:underline">
                админке
              </Link>
              .
            </p>
          )}

          {viewer && viewerIncomplete && !viewerIsAdmin && (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-muted">
                Заполните профиль, чтобы жаловаться и блокировать пользователей.
              </p>
              <Link
                href={`/welcome?next=${encodeURIComponent(nextPath)}`}
                className="btn btn-primary btn-block"
              >
                Завершить профиль
              </Link>
            </div>
          )}

          {canInteract && (
            <>
              <div className="space-y-2.5">
                <p className="text-sm leading-relaxed text-muted">
                  Если пользователь ведёт себя некомфортно, заблокируйте его: вы перестанете видеть
                  друг друга, а общие активности станут недоступны.
                </p>
                <BlockUserButton targetUserId={profile.id} blocked={profile.viewer.hasBlocked} />
              </div>

              <div className="border-t pt-4" style={{ borderColor: "var(--border)" }}>
                {profile.viewer.hasReported ? (
                  <p className="text-sm leading-relaxed text-muted">
                    Вы уже отправляли жалобу на этого пользователя. Спасибо, мы разберёмся.
                  </p>
                ) : (
                  <details className="report-details">
                    <summary>
                      <Flag size={15} aria-hidden="true" />
                      Пожаловаться на пользователя
                    </summary>
                    <ReportForm targetType="user" targetId={profile.id} next={nextPath} />
                  </details>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
