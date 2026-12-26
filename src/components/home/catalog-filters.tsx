"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronDown, MapPin, RotateCcw } from "lucide-react";
import type { ActivityFilters } from "@/lib/types";
import {
  ACTIVITY_KIND_META,
  CATEGORIES,
  CATEGORY_LABELS,
} from "@/lib/constants";
import { buildCatalogHref, hasActiveFilters } from "@/lib/activities/filters";
import { CategoryIcon } from "@/components/ui/category-icon";
import { PickerSheet } from "@/components/ui/picker-sheet";
import { Sheet } from "@/components/ui/sheet";

const TYPE_OPTIONS: Array<{ value: ActivityFilters["type"]; label: string }> = [
  { value: "all", label: "Всё" },
  { value: "meetup", label: ACTIVITY_KIND_META.meetup.plural },
  { value: "event", label: ACTIVITY_KIND_META.event.plural },
];

const WHEN_OPTIONS: Array<{ value: "today" | "weekend"; label: string }> = [
  { value: "today", label: "Сегодня" },
  { value: "weekend", label: "Выходные" },
];

function formatDatePill(date: string | null): string {
  if (!date) return "Любая дата";
  const [year, month, day] = date.split("-");
  return day && month && year ? `${day}.${month}.${year}` : date;
}

type OpenPicker = "city" | "district" | "date" | null;

export function CatalogFilters({
  filters,
  cities,
  districts,
}: {
  filters: ActivityFilters;
  cities: string[];
  districts: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [openPicker, setOpenPicker] = useState<OpenPicker>(null);
  const [draftDate, setDraftDate] = useState(filters.date ?? "");

  const navigate = (overrides: Partial<ActivityFilters>) => {
    const href = buildCatalogHref(filters, overrides);
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  };

  const cityOptions = [...cities];
  if (filters.city && !cityOptions.includes(filters.city)) cityOptions.unshift(filters.city);
  const districtOptions = [...districts];
  if (filters.district && !districtOptions.includes(filters.district)) {
    districtOptions.unshift(filters.district);
  }

  const datePill =
    filters.date
      ? formatDatePill(filters.date)
      : filters.when === "today"
        ? "Сегодня"
        : filters.when === "weekend"
          ? "Выходные"
          : "Любая дата";

  return (
    <div className="card p-2.5 sm:p-4" aria-busy={pending}>
      <div className="chip-scroll" role="group" aria-label="Категории">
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
                style={{ color: active ? "var(--bg)" : "var(--accent)" }}
              />
              {CATEGORY_LABELS[category.value]}
            </Link>
          );
        })}
      </div>

      <div
        className="chip-scroll mt-2.5 items-center border-t pt-2.5"
        style={{ borderColor: "var(--border)" }}
        role="group"
        aria-label="Быстрые фильтры"
      >
        <button
          type="button"
          className="filter-pill"
          data-active={Boolean(filters.city)}
          aria-label={`Город: ${filters.city ?? "Все города"}`}
          aria-haspopup="dialog"
          aria-expanded={openPicker === "city"}
          onClick={() => setOpenPicker("city")}
        >
          <MapPin size={15} aria-hidden="true" />
          <span className="filter-pill-value">{filters.city ?? "Все города"}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="filter-pill"
          data-active={Boolean(filters.district)}
          aria-label={`Район или метро: ${filters.district ?? "Все районы"}`}
          aria-haspopup="dialog"
          aria-expanded={openPicker === "district"}
          onClick={() => setOpenPicker("district")}
        >
          <MapPin size={15} aria-hidden="true" />
          <span className="filter-pill-value">{filters.district ?? "Все районы"}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>

        {WHEN_OPTIONS.map((option) => {
          const active = filters.when === option.value && !filters.date;
          return (
            <Link
              key={option.value}
              href={buildCatalogHref(filters, {
                date: null,
                when: active ? null : option.value,
              })}
              scroll={false}
              className="filter-pill no-underline"
              data-active={active}
              aria-current={active ? "true" : undefined}
            >
              <CalendarDays size={15} aria-hidden="true" />
              {option.label}
            </Link>
          );
        })}

        <button
          type="button"
          className="filter-pill"
          data-active={Boolean(filters.date || filters.when)}
          aria-label={`Дата: ${datePill}`}
          aria-haspopup="dialog"
          aria-expanded={openPicker === "date"}
          onClick={() => {
            setDraftDate(filters.date ?? "");
            setOpenPicker("date");
          }}
        >
          <CalendarDays size={15} aria-hidden="true" />
          <span className="filter-pill-value">{datePill}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>

        <div className="segmented shrink-0" role="group" aria-label="Тип активности">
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
            className="filter-pill filter-pill-reset no-underline"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Сбросить всё
          </Link>
        )}
      </div>

      <PickerSheet
        open={openPicker === "city"}
        title="Выберите город"
        eyebrow="Город"
        allLabel="Все города"
        options={cityOptions.map((item) => ({ value: item, label: item }))}
        value={filters.city ?? ""}
        placeholder="Найти город"
        emptyText="Такого города пока нет в афише"
        onSelect={(value) => {
          navigate({ city: value || null, district: null });
        }}
        onClose={() => setOpenPicker(null)}
      />

      <PickerSheet
        open={openPicker === "district"}
        title="Район или метро"
        eyebrow="Где искать"
        allLabel="Все районы"
        options={districtOptions.map((item) => ({ value: item, label: item }))}
        value={filters.district ?? ""}
        placeholder="Найти район или метро"
        emptyText="Такого района пока нет в афише"
        onSelect={(value) => {
          navigate({ district: value || null });
        }}
        onClose={() => setOpenPicker(null)}
      />

      <Sheet
        open={openPicker === "date"}
        title="Выберите дату"
        eyebrow="Когда"
        onClose={() => setOpenPicker(null)}
      >
        <div className="space-y-4 px-5 pb-5 pt-1">
          <div>
            <label htmlFor="filter-date-input" className="label">
              Дата
            </label>
            <input
              id="filter-date-input"
              type="date"
              className="input text-base"
              value={draftDate}
              onChange={(event) => setDraftDate(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="btn btn-outline btn-block"
              onClick={() => {
                setDraftDate("");
                setOpenPicker(null);
                navigate({ date: null, when: null });
              }}
            >
              Любая дата
            </button>
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!draftDate}
              onClick={() => {
                const nextDate = draftDate || null;
                setOpenPicker(null);
                navigate({ date: nextDate, when: null });
              }}
            >
              Применить
            </button>
          </div>
          <p className="hint">
            Для быстрого выбора можно закрыть окно и нажать «Сегодня» или «Выходные».
          </p>
        </div>
      </Sheet>
    </div>
  );
}
