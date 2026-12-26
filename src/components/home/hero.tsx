import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Plus, Ticket, Users } from "lucide-react";
import type { ActivityCardData } from "@/lib/types";
import { ACTIVITY_KIND_META, CATEGORY_LABELS } from "@/lib/constants";
import { formatCardDate } from "@/lib/time";
import { goingLabel, pluralRu } from "@/lib/utils";
import { CategoryIcon } from "@/components/ui/category-icon";

function FeaturedPreview({ activity }: { activity: ActivityCardData }) {
  const meta = ACTIVITY_KIND_META[activity.kind];
  return (
    <Link
      href={`/activities/${activity.id}`}
      className="hidden min-w-0 max-w-[360px] rounded-[var(--radius-card)] border bg-surface p-4 no-underline shadow-[var(--shadow-soft)] transition-colors hover:border-ink/30 lg:block"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="flex items-center gap-2">
        <span className="chip chip-accent">
          <CategoryIcon category={activity.category} size={13} />
          {CATEGORY_LABELS[activity.category]}
        </span>
        <span className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted">
          {meta.label}
        </span>
      </div>
      <p className="mt-2.5 line-clamp-2 text-[1.05rem] font-extrabold leading-tight text-ink">
        {activity.title}
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-ink">
        <CalendarDays size={14} className="shrink-0 text-accent" aria-hidden="true" />
        {formatCardDate(activity.startsAt)}
      </p>
      <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
        <MapPin size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
        <span className="line-clamp-1">
          {activity.city}
          {activity.district ? `, ${activity.district}` : ""}, {activity.place}
        </span>
      </p>
      <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3" style={{ borderColor: "var(--border)" }}>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          {activity.kind === "event" ? (
            <Ticket size={14} aria-hidden="true" />
          ) : (
            <Users size={14} aria-hidden="true" />
          )}
          {activity.maxParticipants !== null
            ? `${activity.participantsCount} из ${activity.maxParticipants} идут`
            : goingLabel(activity.participantsCount)}
        </span>
        <ArrowRight size={16} className="shrink-0 text-accent" aria-hidden="true" />
      </div>
    </Link>
  );
}

export function Hero({
  featured,
  totalUpcoming,
  cityCount,
}: {
  featured: ActivityCardData | null;
  totalUpcoming: number;
  cityCount: number;
}) {
  return (
    <section className="container-page pt-2.5 sm:pt-6">
      <div className="hero-panel px-3 py-3 sm:px-7 sm:py-5 lg:px-9">
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full opacity-35 blur-3xl"
          style={{ background: "var(--accent-gradient)" }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 lg:gap-8">
          <div className="min-w-0 flex-1">
            <span className="chip hidden sm:inline-flex">
              Живые планы вместо бесконечного скролла
            </span>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:mt-2.5">
              <h1 className="text-[1.58rem] font-extrabold leading-[1.02] tracking-[-0.04em] text-ink sm:text-[2.35rem]">
                Чем <span style={{ color: "var(--accent)" }}>займёмся?</span>
              </h1>
              <p className="mt-0.5 max-w-xl text-[0.8rem] leading-snug text-muted sm:mt-0 sm:text-base sm:leading-relaxed">
                Найдите компанию для прогулки, настолок или спорта — или создайте встречу за пару
                минут.
              </p>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:mt-4">
              <a
                href="#meetings"
                className="btn btn-primary min-h-[40px] px-3.5 py-1.5 text-sm sm:min-h-[44px] sm:px-[1.15rem] sm:py-[0.65rem] sm:text-base"
              >
                Смотреть афишу
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <Link
                href="/activities/new"
                className="btn btn-outline min-h-[40px] px-3.5 py-1.5 text-sm sm:min-h-[44px] sm:px-[1.15rem] sm:py-[0.65rem] sm:text-base"
              >
                <Plus size={16} aria-hidden="true" />
                Создать<span className="hidden sm:inline"> встречу</span>
              </Link>
              <span className="hidden px-1 text-xs font-semibold text-muted sm:inline">
                {totalUpcoming} {pluralRu(totalUpcoming, "активность", "активности", "активностей")}
                {" · "}
                {cityCount} {pluralRu(cityCount, "город", "города", "городов")}
              </span>
            </div>
          </div>

          {featured && <FeaturedPreview activity={featured} />}
        </div>
      </div>
    </section>
  );
}
