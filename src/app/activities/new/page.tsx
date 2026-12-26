import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lightbulb, ShieldCheck } from "lucide-react";
import { requireCompleteUserPage } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { DEFAULT_CITY, isCategory } from "@/lib/constants";
import { addDaysToDateString, dateStringInTimezone, getAppTimezone } from "@/lib/time";
import { firstParam } from "@/lib/utils";
import { ActivityForm } from "@/components/forms/activity-form";

export const metadata: Metadata = { title: "Создать встречу или событие" };

export default async function NewActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireCompleteUserPage("/activities/new");
  const params = await searchParams;
  const initialKind = firstParam(params.kind) === "event" ? "event" : "meetup";
  const categoryParam = firstParam(params.category);
  const initialCategory = isCategory(categoryParam) ? categoryParam : undefined;
  const timeZone = getAppTimezone();
  const now = new Date();
  const today = dateStringInTimezone(now, timeZone);
  const defaultDate = addDaysToDateString(today, 1);
  const cityRows = getDb()
    .prepare("SELECT DISTINCT city FROM activities ORDER BY city COLLATE NOCASE")
    .all() as Array<{ city: string }>;
  const cities = Array.from(new Set([DEFAULT_CITY, ...cityRows.map((row) => row.city)]));

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        В афишу
      </Link>

      <div className="mt-4 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Новое в афише</p>
        <h1 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
          Создайте встречу или событие
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          Опишите идею, выберите время и общественное место. Компания найдётся, а детали удобно
          обсудить в чате участников.
        </p>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="card p-5 sm:p-7">
          <ActivityForm
            cities={cities}
            defaultDate={defaultDate}
            minDate={today}
            timeZone={timeZone}
            initialKind={initialKind}
            initialCategory={initialCategory}
          />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
              <Lightbulb size={18} className="text-accent" aria-hidden="true" />
              Как собрать компанию
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-muted">
              <li>• Назовите конкретную идею: «Настолки для новичков», а не просто «Поиграть».</li>
              <li>• Напишите, что взять с собой и как вас узнать на месте.</li>
              <li>• Для встречи поставьте реальный лимит: 4–6 человек — оптимально для старта.</li>
              <li>• Для события укажите официальную ссылку, чтобы люди понимали, куда идут.</li>
            </ul>
          </div>

          <div
            className="rounded-[var(--radius-card)] border p-5"
            style={{ borderColor: "var(--border)", background: "var(--hero-bg)" }}
          >
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
              <ShieldCheck size={18} className="text-accent" aria-hidden="true" />
              Безопасность прежде всего
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Указывайте только общественные места: кафе, парки, библиотеки, спортзалы. Не
              публикуйте домашние адреса и личные контакты. Сейчас основные встречи проходят в
              Москве, но добавить можно любой город.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
