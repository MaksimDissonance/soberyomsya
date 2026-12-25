import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowLeft, Check, Palette } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { THEMES, THEME_COOKIE, resolveTheme } from "@/lib/constants";
import { firstParam } from "@/lib/utils";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { ThemePreview } from "@/components/theme/theme-preview";
import { ThemePickerButton } from "@/components/forms/theme-picker-button";

export const metadata: Metadata = { title: "Настройки оформления" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const saved = firstParam(params.saved) === "1";
  const cookieStore = await cookies();
  const currentTheme = resolveTheme(cookieStore.get(THEME_COOKIE)?.value);
  const user = await getCurrentUser();
  const currentMeta = THEMES.find((theme) => theme.id === currentTheme);

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href={user ? "/me" : "/"}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {user ? "В профиль" : "На главную"}
      </Link>

      <div className="mt-4 max-w-3xl">
        <span className="chip chip-accent">
          <Palette size={14} aria-hidden="true" />
          Настройки
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-ink sm:text-4xl">Оформление приложения</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          Выберите тему по вкусу. Она меняет цвета, фон, скругления, тени и насыщенность
          заголовков, но не влияет на структуру страниц и других пользователей. Выбор сохраняется
          в этом браузере; по умолчанию включён первый вариант — «Чистый синий».
        </p>
      </div>

      {saved && (
        <NoticeBanner tone="success" className="mt-5 max-w-3xl">
          <span className="inline-flex items-start gap-1.5">
            <Check size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Тема сохранена. Она применяется только в этом браузере — сейчас активна{" "}
              <strong className="font-bold">{currentMeta?.name ?? currentTheme}</strong>.
            </span>
          </span>
        </NoticeBanner>
      )}

      <p className="mt-7 text-sm text-muted">
        Сейчас выбрана тема: <strong className="font-bold text-ink">{currentMeta?.name ?? currentTheme}</strong>
        {user ? " · Она сохранится и после выхода из аккаунта на этом устройстве." : " · Можно менять без входа в аккаунт."}
      </p>

      <div className="mt-6 space-y-10">
        {THEMES.map((theme) => {
          const active = theme.id === currentTheme;
          return (
            <section key={theme.id} className="space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold text-ink sm:text-2xl">{theme.name}</h2>
                    {active && <span className="badge badge-success">Активна</span>}
                  </div>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                    {theme.tagline}
                  </p>
                  <p className="mt-1 text-xs text-muted">{theme.reference}</p>
                </div>
                <div className="w-full shrink-0 sm:w-64">
                  <ThemePickerButton themeId={theme.id} themeName={theme.name} current={active} />
                </div>
              </div>
              <ThemePreview themeId={theme.id} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
