import Link from "next/link";
import { Bell, CalendarDays, Dices, LogOut, Palette, Plus, Search } from "lucide-react";
import type { CurrentUser } from "@/lib/types";
import { logoutAction } from "@/app/actions/auth";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";

export function SiteHeader({
  user,
  unreadNotifications = 0,
}: {
  user: CurrentUser | null;
  unreadNotifications?: number;
}) {
  const displayName = user?.displayName.trim() || "Профиль";
  return (
    <header className="site-header">
      <div className="container-page flex h-14 items-center justify-between gap-3 sm:h-[68px]">
        <Logo />

        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Основная навигация">
          <Link
            href="/#meetings"
            className="rounded-full px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
          >
            Афиша
          </Link>
          <Link
            href="/board-games"
            className="rounded-full px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
          >
            Настолки в Москве
          </Link>
          <Link
            href="/?type=event#meetings"
            className="rounded-full px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
          >
            Найти событие
          </Link>
          {user && (
            <Link
              href="/me"
              className="rounded-full px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
            >
              Мои встречи
            </Link>
          )}
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className="rounded-full px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
            >
              Админка
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/activities/new"
            className="btn btn-primary btn-sm hidden lg:inline-flex"
          >
            <Plus size={15} aria-hidden="true" />
            Создать встречу
          </Link>
          <Link
            href="/settings"
            className="icon-btn"
            aria-label="Настройки оформления"
            title="Настройки оформления"
          >
            <Palette size={18} aria-hidden="true" />
          </Link>
          {user ? (
            <>
              <Link
                href="/notifications"
                className="icon-btn relative"
                aria-label={
                  unreadNotifications > 0
                    ? `Уведомления, непрочитанных: ${unreadNotifications}`
                    : "Уведомления"
                }
                title="Уведомления"
              >
                <Bell size={18} aria-hidden="true" />
                {unreadNotifications > 0 && (
                  <span
                    className="absolute -right-0.5 -top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full px-1 text-[0.65rem] font-bold leading-[18px]"
                    style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
                    aria-hidden="true"
                  >
                    {unreadNotifications > 99 ? "99+" : unreadNotifications}
                  </span>
                )}
              </Link>
              <Link
                href="/me"
                className="hidden items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3.5 text-sm font-semibold text-ink no-underline transition-colors hover:border-ink sm:inline-flex"
              >
                <Avatar
                  name={displayName}
                  avatarConfig={user.avatarConfig}
                  avatarImage={user.avatarImage}
                  seed={user.id}
                  size={30}
                />
                <span className="max-w-[140px] truncate">{displayName}</span>
              </Link>
              <Link href="/me" className="sm:hidden" aria-label="Профиль">
                <Avatar
                  name={displayName}
                  avatarConfig={user.avatarConfig}
                  avatarImage={user.avatarImage}
                  seed={user.id}
                  size={36}
                />
              </Link>
              <form action={logoutAction}>
                <button type="submit" className="icon-btn" aria-label="Выйти" title="Выйти">
                  <LogOut size={18} aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm">
                Войти
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm hidden sm:inline-flex">
                Создать аккаунт
              </Link>
            </>
          )}
        </div>
      </div>

      <nav
        className="border-t xl:hidden"
        style={{ borderColor: "color-mix(in srgb, var(--border) 75%, transparent)" }}
        aria-label="Основные действия"
      >
        <div className="container-page chip-scroll items-center gap-1.5 py-2 sm:gap-2">
          <Link
            href="/#meetings"
            className="quick-link flex-1 justify-center px-2 text-[0.72rem] sm:flex-none sm:px-3.5 sm:text-[0.8rem]"
            aria-label="Афиша"
          >
            <CalendarDays size={14} aria-hidden="true" />
            Афиша
          </Link>
          <Link
            href="/board-games"
            className="quick-link flex-1 justify-center px-2 text-[0.72rem] sm:flex-none sm:px-3.5 sm:text-[0.8rem]"
            aria-label="Настолки в Москве"
          >
            <Dices size={14} aria-hidden="true" />
            <span className="sm:hidden">Настолки</span>
            <span className="hidden sm:inline">Настолки в Москве</span>
          </Link>
          <Link
            href="/?type=event#meetings"
            className="quick-link flex-1 justify-center px-2 text-[0.72rem] sm:flex-none sm:px-3.5 sm:text-[0.8rem]"
            aria-label="Найти событие"
          >
            <Search size={14} aria-hidden="true" />
            <span className="sm:hidden">События</span>
            <span className="hidden sm:inline">Найти событие</span>
          </Link>
          <Link
            href="/activities/new"
            className="quick-link quick-link-primary flex-1 justify-center px-2 text-[0.72rem] sm:flex-none sm:px-3.5 sm:text-[0.8rem]"
            aria-label="Создать встречу"
          >
            <Plus size={14} aria-hidden="true" />
            <span className="sm:hidden">Создать</span>
            <span className="hidden sm:inline">Создать встречу</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
