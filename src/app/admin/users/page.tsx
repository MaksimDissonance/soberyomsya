import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { listAdminUsers } from "@/lib/admin/service";
import { formatShortDate } from "@/lib/time";
import { Avatar } from "@/components/ui/avatar";
import {
  AdminOrganizerVerifyButton,
  AdminRevokeSessionsButton,
  AdminUserBanButton,
} from "@/components/forms/admin-forms";

export const metadata: Metadata = { title: "Пользователи" };

export default async function AdminUsersPage() {
  const admin = await requireAdminPage();
  const users = listAdminUsers(getDb(), admin.id);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-ink">Пользователи</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Бан завершает все сессии, запрещает вход, убирает активности пользователя из афиши и
          закрывает новые жалобы на него. Разбан возвращает доступ. Администраторов и себя
          заблокировать нельзя. Подтверждение организатора ставит бейдж «Проверен» в профиле и на
          его встречах — отмечайте так тех, кого знаете лично или проверили вручную. Кнопка
          «Завершить сессии» выкидывает пользователя из всех браузеров и приложений, не блокируя
          аккаунт.
        </p>
      </div>

      <div className="space-y-3">
        {users.map((user) => {
          const isSelf = user.id === admin.id;
          const isAdminTarget = user.role === "admin";
          const disabled = isSelf || isAdminTarget;
          const disabledReason = isSelf
            ? "Нельзя заблокировать самого себя"
            : isAdminTarget
              ? "Администратора нельзя заблокировать"
              : undefined;
          return (
            <article
              key={user.id}
              className="card flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <Avatar
                  name={user.displayName || "Пользователь"}
                  avatarConfig={user.avatarConfig}
                  avatarImage={user.avatarImage}
                  seed={user.id}
                  size={46}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/users/${user.id}`}
                      className="font-bold text-ink no-underline hover:underline"
                    >
                      {user.displayName || "Без имени"}
                    </Link>
                    {user.role === "admin" && <span className="badge badge-accent">Админ</span>}
                    {user.verifiedOrganizerAt && (
                      <span className="badge badge-success">Проверенный организатор</span>
                    )}
                    {user.bannedAt && <span className="badge badge-danger">Забанен</span>}
                    {isSelf && <span className="badge badge-neutral">Это вы</span>}
                  </div>
                  <p className="mt-1 break-all text-sm text-muted">{user.email}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    С нами с {formatShortDate(user.createdAt)} · Активностей:{" "}
                    {user.activitiesCount} · Жалоб на пользователя: {user.reportsAgainstCount}
                    {user.bannedAt ? ` · Забанен ${formatShortDate(user.bannedAt)}` : ""}
                    {" · "}
                    <Link
                      href={`/admin/audit?q=${encodeURIComponent(user.email)}`}
                      className="text-accent no-underline hover:underline"
                    >
                      действия в журнале
                    </Link>
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-start gap-2">
                <AdminOrganizerVerifyButton
                  userId={user.id}
                  verified={Boolean(user.verifiedOrganizerAt)}
                  disabled={Boolean(user.bannedAt) && !user.verifiedOrganizerAt}
                  disabledReason="Сначала разблокируйте пользователя"
                />
                <AdminRevokeSessionsButton
                  userId={user.id}
                  disabled={isSelf}
                  disabledReason="Это завершит вашу текущую сессию"
                />
                <AdminUserBanButton
                  userId={user.id}
                  banned={Boolean(user.bannedAt)}
                  disabled={disabled}
                  disabledReason={disabledReason}
                />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
