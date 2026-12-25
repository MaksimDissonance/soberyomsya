import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Plus, Sparkles, Ticket, Users } from "lucide-react";
import type { ActivityCardData } from "@/lib/types";
import { ACTIVITY_KIND_META, CATEGORY_LABELS } from "@/lib/constants";
import { formatCardDate } from "@/lib/time";
import { goingLabel, pluralRu } from "@/lib/utils";
import { AvatarStack } from "@/components/ui/avatar";
import { CategoryIcon } from "@/components/ui/category-icon";
import { ProgressRing } from "@/components/ui/progress-ring";

function FeaturedTicket({ activity }: { activity: ActivityCardData }) {
  const meta = ACTIVITY_KIND_META[activity.kind];
  return (
    <div
      className="relative z-10 rounded-[var(--radius-card)] border bg-surface p-5 sm:p-6"
      style={{
        borderColor: "var(--border)",
        background: "var(--surface)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="chip chip-accent">
          <CategoryIcon category={activity.category} size={14} />
          {CATEGORY_LABELS[activity.category]}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-muted">
          {activity.kind === "event" ? (
            <Ticket size={13} aria-hidden="true" />
          ) : (
            <Users size={13} aria-hidden="true" />
          )}
          {meta.label}
        </span>
      </div>

      <h2 className="mt-4 text-[1.55rem] font-extrabold leading-[1.12] text-ink sm:text-[1.75rem]">
        <Link
          href={`/activities/${activity.id}`}
          className="text-ink no-underline after:absolute after:inset-0 after:rounded-[var(--radius-card)] after:content-['']"
        >
          {activity.title}
        </Link>
      </h2>

      <div className="mt-4 space-y-2 text-sm">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <CalendarDays size={16} className="shrink-0 text-accent" aria-hidden="true" />
          {formatCardDate(activity.startsAt)}
        </p>
        <p className="flex items-start gap-2 text-muted">
          <MapPin size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <span>
            {activity.city}, {activity.place}
          </span>
        </p>
      </div>

      <div
        className="mt-5 flex items-center justify-between gap-4 border-t pt-4"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="min-w-0">
          <AvatarStack
            users={activity.participantsPreview}
            total={activity.participantsCount}
            size={28}
          />
          <p className="mt-2 truncate text-sm font-semibold text-ink">
            {activity.maxParticipants !== null
              ? `${activity.participantsCount} из ${activity.maxParticipants} уже идут`
              : goingLabel(activity.participantsCount)}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted">
            {meta.organizerLabel}: {activity.organizer.displayName}
          </p>
        </div>
        {activity.maxParticipants !== null ? (
          <ProgressRing
            value={activity.participantsCount}
            max={activity.maxParticipants}
            size={72}
            stroke={7}
          />
        ) : (
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-soft-ink">
            <Ticket size={22} aria-hidden="true" />
          </span>
        )}
      </div>
    </div>
  );
}

function EmptyTicket() {
  return (
    <div
      className="relative z-10 rounded-[var(--radius-card)] border bg-surface p-5 sm:p-6"
      style={{
        borderColor: "var(--border)",
        background: "var(--surface)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-soft-ink">
        <Sparkles size={22} aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-[1.55rem] font-extrabold leading-[1.12] text-ink sm:text-[1.75rem]">
        Здесь может быть ваша встреча
      </h2>
      <p className="mt-2.5 text-sm leading-relaxed text-muted">
        Настолки, прогулка, выставка или спортивная игра — назовите идею, выберите время и место, а
        компания подтянется.
      </p>
      <div className="mt-5 flex items-center gap-2">
        {[0, 1, 2].map((slot) => (
          <span
            key={slot}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-dashed text-muted"
            style={{ borderColor: "var(--border)" }}
            aria-hidden="true"
          >
            <Plus size={15} />
          </span>
        ))}
        <span className="ml-1 text-xs font-semibold text-muted">Место для ваших людей</span>
      </div>
      <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--border)" }}>
        <Link href="/activities/new" className="btn btn-primary btn-block">
          Создать первую встречу
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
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
    <section className="container-page pt-5 sm:pt-8">
      <div className="hero-panel grid gap-10 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:items-center lg:gap-8 lg:px-12 lg:py-14">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
          style={{ background: "var(--accent-gradient)" }}
          aria-hidden="true"
        />
        <div className="relative z-10">
          <span className="chip chip-accent">
            <Sparkles size={14} aria-hidden="true" />
            Живые планы вместо бесконечного скролла
          </span>
          <h1 className="hero-title mt-4 text-ink">
            Чем <span style={{ color: "var(--accent)" }}>займёмся?</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Найдите компанию для прогулки, настолок или спорта — или соберите свою встречу за пару
            минут. Общение и детали уже внутри.
          </p>

          <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap">
            <Link href="/activities/new" className="btn btn-primary btn-lg">
              Создать встречу или событие
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a href="#meetings" className="btn btn-outline btn-lg">
              Смотреть афишу
            </a>
          </div>

          <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                Сейчас в афише
              </dt>
              <dd className="mt-1 text-2xl font-extrabold text-ink">
                {totalUpcoming}
                <span className="ml-1.5 text-sm font-semibold text-muted">
                  {pluralRu(totalUpcoming, "активность", "активности", "активностей")}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">География</dt>
              <dd className="mt-1 text-2xl font-extrabold text-ink">
                {cityCount}
                <span className="ml-1.5 text-sm font-semibold text-muted">
                  {pluralRu(cityCount, "город", "города", "городов")}
                </span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[400px] pb-4 lg:max-w-[420px]">
          <div
            className="absolute -right-1 top-5 h-[88%] w-[92%] rotate-[5deg] rounded-[var(--radius-card)] opacity-80"
            style={{ background: "var(--accent-gradient)" }}
            aria-hidden="true"
          />
          <div
            className="absolute -left-2 bottom-0 h-[58%] w-[56%] -rotate-[7deg] rounded-[26px] border"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            aria-hidden="true"
          />
          <div className="relative">
            {featured ? <FeaturedTicket activity={featured} /> : <EmptyTicket />}
          </div>
          <span className="chip absolute -left-1 top-7 z-20 hidden -rotate-[4deg] shadow-md sm:inline-flex">
            <Users size={14} aria-hidden="true" />
            Без бесконечных переписок
          </span>
          {featured && (
            <span className="chip chip-accent absolute -bottom-1 right-3 z-20 rotate-[2deg] shadow-md">
              <Sparkles size={14} aria-hidden="true" />
              Офлайн важнее онлайна
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
