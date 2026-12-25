import type { Metadata } from "next";
import Link from "next/link";
import { Palette } from "lucide-react";
import { THEMES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ThemePreview } from "@/components/theme/theme-preview";

export const metadata: Metadata = { title: "Варианты дизайна" };

export default async function DesignPage() {
  const user = await getCurrentUser();
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="max-w-3xl">
        <span className="chip chip-accent">
          <Palette size={14} aria-hidden="true" />
          Витрина дизайна
        </span>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
          Пять настроений одного приложения
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          Все темы собраны из одних и тех же компонентов и данных: меняются только цвета, фоны,
          радиусы, тени и насыщенность заголовков. Здесь варианты можно сравнить рядом. Включить
          одну тему для всего приложения может администратор в разделе «Админка → Дизайн».
        </p>
        {user?.role === "admin" && (
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/admin/design" className="btn btn-dark btn-sm">
              Перейти к переключению тем
            </Link>
          </div>
        )}
      </div>

      <div className="mt-10 space-y-12">
        {THEMES.map((theme, index) => (
          <section key={theme.id} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">
                  Вариант {index + 1} · {theme.id}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">{theme.name}</h2>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{theme.tagline}</p>
                <p className="mt-1 text-xs text-muted">{theme.reference}</p>
              </div>
            </div>
            <ThemePreview themeId={theme.id} />
          </section>
        ))}
      </div>
    </div>
  );
}
