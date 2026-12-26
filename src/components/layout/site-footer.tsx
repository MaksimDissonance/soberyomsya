import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { SITE_NAME } from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border">
      <div className="container-page flex flex-col gap-5 py-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-md space-y-2">
          <Logo />
          <p className="text-sm leading-relaxed text-muted">
            Живые встречи и события вместо бесконечного скролла. Выбирайте общественные места — кафе,
            парки, библиотеки и площадки.
          </p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-ink" aria-label="Навигация в подвале">
          <Link href="/#meetings" className="no-underline hover:underline">
            Афиша
          </Link>
          <Link href="/board-games" className="no-underline hover:underline">
            Настолки в Москве
          </Link>
          <Link href="/activities/new" className="no-underline hover:underline">
            Создать
          </Link>
          <Link href="/settings" className="no-underline hover:underline">
            Оформление
          </Link>
          <Link href="/legal/terms" className="no-underline hover:underline">
            Соглашение
          </Link>
          <Link href="/legal/privacy" className="no-underline hover:underline">
            Конфиденциальность
          </Link>
          <Link href="/legal/rules" className="no-underline hover:underline">
            Правила встреч
          </Link>
        </nav>
      </div>
      <div className="container-page flex flex-col gap-1 border-t border-border py-4 text-xs text-muted sm:flex-row sm:justify-between">
        <span>© 2026 {SITE_NAME}. Для встреч в общественных местах. 14+</span>
        <span>Берегите себя и договаривайтесь заранее.</span>
      </div>
    </footer>
  );
}
