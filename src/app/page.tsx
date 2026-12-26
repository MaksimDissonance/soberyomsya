import Link from "next/link";
import { CalendarX2, Plus, SearchX } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { listCatalog } from "@/lib/activities/service";
import { hasActiveFilters, parseCatalogFilters } from "@/lib/activities/filters";
import { HOME_NOTICES } from "@/lib/constants";
import { Hero } from "@/components/home/hero";
import { CatalogFilters } from "@/components/home/catalog-filters";
import { ActivityCard } from "@/components/activity/activity-card";
import { EmptyState } from "@/components/ui/empty-state";
import { NoticeBanner } from "@/components/ui/notice-banner";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filters = parseCatalogFilters(params);
  const user = await getCurrentUser();
  const catalog = listCatalog(getDb(), filters, user?.id ?? null, new Date());
  const noticeCode = typeof params.notice === "string" ? params.notice : undefined;
  const notice = noticeCode ? HOME_NOTICES[noticeCode] : undefined;
  const filtered = hasActiveFilters(filters);

  return (
    <>
      <Hero
        featured={catalog.featured}
        totalUpcoming={catalog.totalUpcoming}
        cityCount={catalog.cities.length}
      />

      <section id="meetings" className="container-page mt-12 scroll-mt-24 sm:mt-16">
        {notice && (
          <NoticeBanner tone={noticeCode === "logged-out" ? "info" : "success"} className="mb-5">
            {notice}
          </NoticeBanner>
        )}

        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Афиша</p>
            <h2 className="mt-1.5 text-3xl font-extrabold text-ink sm:text-4xl">
              Ближайшие встречи и события
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Выберите, чем хочется заняться, — а мы покажем, кто уже собирается. Или создайте своё
              за пару минут.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/board-games" className="btn btn-outline hidden sm:inline-flex">
              Настолки в Москве
            </Link>
            <Link href="/activities/new" className="btn btn-dark hidden sm:inline-flex">
              <Plus size={17} aria-hidden="true" />
              Создать своё
            </Link>
          </div>
        </div>

        <CatalogFilters
          key={`${filters.type}:${filters.category ?? ""}:${filters.city ?? ""}:${filters.district ?? ""}:${filters.date ?? ""}:${filters.when ?? ""}`}
          filters={filters}
          cities={catalog.cities}
          districts={catalog.districts}
        />

        <div className="mt-6">
          {catalog.totalUpcoming === 0 ? (
            <EmptyState
              icon={<CalendarX2 size={23} />}
              title="Пока ни одной встречи или события"
              description="Самое время собрать первую компанию: настолки, прогулка, выставка — что угодно. Создание займёт пару минут."
              action={
                <Link href="/activities/new" className="btn btn-primary">
                  <Plus size={17} aria-hidden="true" />
                  Создать первым
                </Link>
              }
            />
          ) : catalog.activities.length === 0 ? (
            <EmptyState
              icon={<SearchX size={23} />}
              title="Ничего не нашлось"
              description="Попробуйте изменить фильтры: выбрать другую категорию, город или дату."
              action={
                <Link href="/#meetings" className="btn btn-primary">
                  Сбросить фильтры
                </Link>
              }
            />
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                <span>
                  Найдено: <strong className="font-bold text-ink">{catalog.activities.length}</strong>
                </span>
                {filtered && (
                  <Link
                    href="/#meetings"
                    className="font-semibold text-accent no-underline hover:underline"
                  >
                    Сбросить фильтры
                  </Link>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {catalog.activities.map((activity) => (
                  <ActivityCard key={activity.id} activity={activity} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
