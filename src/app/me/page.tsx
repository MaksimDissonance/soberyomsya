import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Bell, CalendarDays, Palette, Plus, ShieldOff, Trash2 } from "lucide-react";
import { requireCompleteUserPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { getOrganizerStats, listMyActivities } from "@/lib/activities/service";
import { listBlockedUsers } from "@/lib/social/blocks";
import { ME_NOTICES } from "@/lib/constants";
import { firstParam } from "@/lib/utils";
import { formatShortDate } from "@/lib/time";
import { Avatar } from "@/components/ui/avatar";
import { ActivityCard } from "@/components/activity/activity-card";
import { EmptyState } from "@/components/ui/empty-state";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { UnblockUserButton } from "@/components/forms/block-buttons";
import { DeleteAccountForm } from "@/components/forms/delete-account-form";

export const metadata: Metadata = { title: "Мои встречи" };

export default async function MePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const user = await requireCompleteUserPage("/me");
  const db = getDb();
  const now = new Date();
  const data = listMyActivities(db, user.id, now);
  const stats = getOrganizerStats(db, user.id, now);
  const blocked = listBlockedUsers(db, user.id);
  const noticeCode = firstParam(params.notice);
  const notice = noticeCode ? ME_NOTICES[noticeCode] : undefined;

  return (
    <div className="container-page py-8 sm:py-10">
      {notice && (
        <NoticeBanner tone={noticeCode === "banned" ? "warning" : "success"} className="mb-5">
          {notice}
        </NoticeBanner>
      )}

      <section className="card overflow-hidden">
        <div className="p-6 sm:p-8" style={{ background: "var(--hero-bg)" }}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 flex-col items-start gap-4 min-[440px]:flex-row">
              <Avatar
                name={user.displayName}
                avatarConfig={user.avatarConfig}
                avatarImage={user.avatarImage}
                seed={user.id}
                size={88}
                ring
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
                    {user.displayName}
                  </h1>
                  {user.role === "admin" && <span className="badge badge-accent">Администратор</span>}
                  {stats.verified && (
                    <span className="badge badge-success">
                      <BadgeCheck size={13} aria-hidden="true" />
                      Проверенный организатор
                    </span>
                  )}
                </div>
                {(stats.hostedCount > 0 || stats.markedCount > 0) && (
                  <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                    {stats.hostedCount > 0 && (
                      <span className="chip">Проведено встреч и событий: {stats.hostedCount}</span>
                    )}
                    {stats.markedCount > 0 && (
                      <span className="chip">
                        Явка: {stats.showRate}% ({stats.attendedCount} из {stats.markedCount})
                      </span>
                    )}
                  </div>
                )}
                <p className="mt-2 max-w-xl whitespace-pre-line text-sm leading-relaxed text-muted">
                  {user.bio ||
                    "Пока без рассказа о себе. Добавьте пару слов — людям проще решиться на встречу с вами."}
                </p>
                <p className="mt-3 text-xs text-muted">
                  Email для входа: <span className="font-semibold text-ink">{user.email}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/me/edit" className="btn btn-dark btn-sm">
                Редактировать профиль
              </Link>
              <Link href="/notifications" className="btn btn-outline btn-sm">
                <Bell size={15} aria-hidden="true" />
                Уведомления
              </Link>
              <Link href="/settings" className="btn btn-outline btn-sm">
                <Palette size={15} aria-hidden="true" />
                Оформление
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="meetings" className="mt-10 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Ваши планы</p>
            <h2 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">Ближайшие</h2>
          </div>
          <Link href="/activities/new" className="btn btn-primary btn-sm">
            <Plus size={16} aria-hidden="true" />
            Создать
          </Link>
        </div>

        {data.upcoming.length > 0 ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.upcoming.map((activity) => (
              <ActivityCard key={activity.id} activity={activity} />
            ))}
          </div>
        ) : (
          <EmptyState
            className="mt-5"
            icon={<CalendarDays size={23} />}
            title="Пока вы никуда не идёте"
            description="Найдите интересную встречу или событие в афише — или создайте своё и соберите компанию."
            action={
              <>
                <Link href="/#meetings" className="btn btn-primary">
                  Смотреть афишу
                </Link>
                <Link href="/activities/new" className="btn btn-outline">
                  <Plus size={16} aria-hidden="true" />
                  Создать своё
                </Link>
              </>
            }
          />
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold text-ink sm:text-3xl">Архив</h2>
        <p className="mt-1 text-sm text-muted">Завершённые и отменённые встречи и события.</p>
        {data.archive.length > 0 ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.archive.map((activity) => (
              <ActivityCard key={activity.id} activity={activity} />
            ))}
          </div>
        ) : (
          <p
            className="mt-4 rounded-[var(--radius-card)] border border-dashed p-6 text-sm text-muted"
            style={{ borderColor: "var(--border)" }}
          >
            Здесь появятся завершённые и отменённые активности.
          </p>
        )}
      </section>

      {blocked.length > 0 && (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-ink sm:text-3xl">
            <ShieldOff size={22} className="text-accent" aria-hidden="true" />
            Заблокированные пользователи
          </h2>
          <p className="mt-1 text-sm text-muted">
            Их встречи, события и профили не показываются вам, а общие активности недоступны.
          </p>
          <div className="card mt-4 overflow-hidden">
            {blocked.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b p-4 last:border-b-0"
                style={{ borderColor: "var(--border)" }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    name={item.displayName}
                    avatarConfig={item.avatarConfig}
                    avatarImage={item.avatarImage}
                    seed={item.id}
                    size={40}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">
                      {item.displayName || "Без имени"}
                    </p>
                    <p className="text-xs text-muted">
                      Заблокирован {formatShortDate(item.blockedAt)}
                    </p>
                  </div>
                </div>
                <UnblockUserButton targetUserId={item.id} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card mt-10 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-ink">
          <Trash2 size={20} className="text-danger" aria-hidden="true" />
          Удаление аккаунта
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
          Вы можете в любой момент удалить аккаунт и все связанные данные: профиль, созданные
          встречи и события, сообщения в чатах, жалобы и блокировки. Это действие нельзя отменить.
        </p>
        <div className="mt-4 max-w-xl">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}
