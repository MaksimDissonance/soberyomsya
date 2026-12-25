"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, MapPin, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { ActivityFilters } from "@/lib/types";
import {
  ACTIVITY_KIND_META,
  CATEGORIES,
  CATEGORY_LABELS,
} from "@/lib/constants";
import { buildCatalogHref, hasActiveFilters } from "@/lib/activities/filters";
import { CategoryIcon } from "@/components/ui/category-icon";

const TYPE_OPTIONS: Array<{ value: ActivityFilters["type"]; label: string }> = [
  { value: "all", label: "Всё" },
  { value: "meetup", label: ACTIVITY_KIND_META.meetup.plural },
  { value: "event", label: ACTIVITY_KIND_META.event.plural },
];

export function CatalogFilters({
  filters,
  cities,
}: {
  filters: ActivityFilters;
  cities: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [city, setCity] = useState(filters.city ?? "");
  const [date, setDate] = useState(filters.date ?? "");

  const navigate = (overrides: Partial<ActivityFilters>) => {
    const href = buildCatalogHref(filters, overrides);
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  };

  const cityOptions = [...cities];
  if (city && !cityOptions.includes(city)) cityOptions.unshift(city);

  return (
    <div className="card p-4 sm:p-5" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="segmented" role="group" aria-label="Тип активности">
          {TYPE_OPTIONS.map((option) => (
            <Link
              key={option.value}
              href={buildCatalogHref(filters, { type: option.value })}
              scroll={false}
              className="segmented-item"
              data-active={filters.type === option.value}
              aria-current={filters.type === option.value ? "true" : undefined}
            >
              {option.label}
            </Link>
          ))}
        </div>

        {hasActiveFilters(filters) && (
          <Link
            href="/#meetings"
            scroll={false}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent no-underline hover:underline"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Сбросить всё
          </Link>
        )}
      </div>

      <div className="chip-scroll mt-4" role="group" aria-label="Категории">
        <Link
          href={buildCatalogHref(filters, { category: null })}
          scroll={false}
          className="chip no-underline"
          style={
            filters.category === null
              ? { background: "var(--ink)", color: "var(--bg)" }
              : undefined
          }
          aria-current={filters.category === null ? "true" : undefined}
        >
          Все категории
        </Link>
        {CATEGORIES.map((category) => {
          const active = filters.category === category.value;
          return (
            <Link
              key={category.value}
              href={buildCatalogHref(filters, { category: category.value })}
              scroll={false}
              className="chip no-underline"
              style={active ? { background: "var(--ink)", color: "var(--bg)" } : undefined}
              aria-current={active ? "true" : undefined}
            >
              <CategoryIcon
                category={category.value}
                size={14}
                style={active ? { color: "var(--accent)" } : { color: "var(--accent)" }}
              />
              {CATEGORY_LABELS[category.value]}
            </Link>
          );
        })}
      </div>

      <form
        method="get"
        action="/#meetings"
        className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        style={{ borderColor: "var(--border)" }}
        onSubmit={(event) => {
          event.preventDefault();
          navigate({ city: city || null, date: date || null });
        }}
      >
        {filters.type !== "all" && <input type="hidden" name="type" value={filters.type} />}
        {filters.category && <input type="hidden" name="category" value={filters.category} />}

        <div>
          <label htmlFor="filter-city" className="label text-xs">
            <MapPin size={13} className="mr-1 inline text-accent" aria-hidden="true" />
            Город
          </label>
          <select
            id="filter-city"
            name="city"
            className="select"
            value={city}
            onChange={(event) => {
              const value = event.target.value;
              setCity(value);
              navigate({ city: value || null });
            }}
          >
            <option value="">Все города</option>
            {cityOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-date" className="label text-xs">
            <CalendarDays size={13} className="mr-1 inline text-accent" aria-hidden="true" />
            Дата
          </label>
          <input
            id="filter-date"
            type="date"
            name="date"
            className="input"
            value={date}
            onChange={(event) => {
              const value = event.target.value;
              setDate(value);
              navigate({ date: value || null });
            }}
          />
        </div>

        <button type="submit" className="btn btn-dark sm:min-w-[124px]" disabled={pending}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          {pending ? "Обновляем…" : "Показать"}
        </button>
      </form>
    </div>
  );
}
