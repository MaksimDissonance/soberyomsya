import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { getTheme } from "@/lib/settings";
import { THEMES } from "@/lib/constants";
import { firstParam } from "@/lib/utils";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { ThemePreview } from "@/components/theme/theme-preview";
import { ThemeApplyButton } from "@/components/forms/admin-forms";

export const metadata: Metadata = { title: "Дизайн" };

export default async function AdminDesignPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const current = getTheme(getDb());
  const saved = firstParam(params.saved) === "1";
  const currentTheme = THEMES.find((theme) => theme.id === current);

  return (
    <div className="space-y-6">
      {saved && (
        <NoticeBanner tone="success">
          Тема применена для всего приложения. Откройте сайт в новой вкладке или обновите
          страницу, чтобы увидеть её целиком.
        </NoticeBanner>
      )}

      <div>
        <h2 className="text-2xl font-extrabold text-ink">Дизайн для всего приложения</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
          Выберите одну из пяти тем. Она применится ко всем страницам и всем пользователям: цвета,
          фон, радиусы, тени и насыщенность заголовков. Сейчас включена тема{" "}
          <strong className="font-bold text-ink">{currentTheme?.name ?? current}</strong>. Все
          варианты также показаны на публичной витрине{" "}
          <a href="/design" target="_blank" rel="noreferrer" className="font-semibold text-accent no-underline hover:underline">
            /design
          </a>
          .
        </p>
      </div>

      <div className="space-y-10">
        {THEMES.map((theme) => {
          const active = theme.id === current;
          return (
            <section key={theme.id} className="space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-extrabold text-ink">{theme.name}</h3>
                    {active && <span className="badge badge-success">Активна</span>}
                    <span className="text-xs text-muted">{theme.id}</span>
                  </div>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                    {theme.tagline}
                  </p>
                  <p className="mt-1 text-xs text-muted">{theme.reference}</p>
                </div>
                <div className="w-full shrink-0 sm:w-64">
                  <ThemeApplyButton themeId={theme.id} themeName={theme.name} current={active} />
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
