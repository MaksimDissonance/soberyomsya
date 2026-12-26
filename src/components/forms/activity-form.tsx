"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Sparkles, Ticket, Users } from "lucide-react";
import { createActivityAction } from "@/app/actions/activities";
import type { FormState } from "@/lib/forms";
import {
  ACTIVITY_KIND_META,
  CATEGORIES,
  DEFAULT_CITY,
  LIMITS,
  type ActivityKind,
  type Category,
} from "@/lib/constants";
import { MIN_PARTICIPANTS_DEFAULT } from "@/lib/activities/availability";
import { cn } from "@/lib/utils";
import { NoticeBanner } from "@/components/ui/notice-banner";

function getError(state: FormState, key: string): string | undefined {
  return state?.fieldErrors?.[key];
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error" role="alert">
      {message}
    </p>
  );
}

export function ActivityForm({
  cities,
  defaultDate,
  minDate,
  timeZone,
  initialKind = "meetup",
  initialCategory,
}: {
  cities: string[];
  defaultDate: string;
  minDate: string;
  timeZone: string;
  initialKind?: ActivityKind;
  initialCategory?: Category;
}) {
  const [state, action, pending] = useActionState(createActivityAction, null);
  const [kind, setKind] = useState<ActivityKind>(
    state?.values?.kind === "event" || state?.values?.kind === "meetup"
      ? state.values.kind
      : initialKind,
  );
  const meta = ACTIVITY_KIND_META[kind];
  const values = state?.values;
  const dateTimeError = [getError(state, "date"), getError(state, "time")]
    .filter(Boolean)
    .join(" · ");

  const cityOptions = cities.includes(DEFAULT_CITY) ? cities : [DEFAULT_CITY, ...cities];

  return (
    <form action={action} className="space-y-6">
      {state && !state.ok && state.message && (
        <NoticeBanner tone="error">{state.message}</NoticeBanner>
      )}

      <fieldset>
        <legend className="label">Что создаём?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              {
                value: "meetup",
                title: "Встреча",
                text: "Собираю компанию: настолки, прогулка, спорт — с лимитом участников.",
                icon: Users,
              },
              {
                value: "event",
                title: "Событие",
                text: "Добавляю интересное событие со ссылкой: выставка, лекция, маркет.",
                icon: Ticket,
              },
            ] as const
          ).map((option) => {
            const active = kind === option.value;
            const Icon = option.icon;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border p-4 transition-colors",
                  active ? "shadow-[var(--shadow-soft)]" : "hover:border-ink/30",
                )}
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border)",
                  background: active ? "var(--accent-soft)" : "var(--surface)",
                }}
              >
                <input
                  type="radio"
                  name="kind"
                  value={option.value}
                  checked={active}
                  onChange={() => setKind(option.value)}
                  className="mt-1 h-4 w-4 shrink-0"
                  style={{ accentColor: "var(--accent)" }}
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Icon size={17} className="text-accent" aria-hidden="true" />
                    {option.title}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    {option.text}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="activity-title" className="label">
          Название
        </label>
        <input
          id="activity-title"
          name="title"
          type="text"
          className="input"
          placeholder={meta.titlePlaceholder}
          required
          minLength={LIMITS.titleMin}
          maxLength={LIMITS.titleMax}
          defaultValue={values?.title ?? ""}
          aria-invalid={Boolean(getError(state, "title"))}
          aria-describedby={getError(state, "title") ? "activity-title-error" : undefined}
        />
        <FieldError id="activity-title-error" message={getError(state, "title")} />
      </div>

      <div>
        <label htmlFor="activity-description" className="label">
          Описание
        </label>
        <textarea
          id="activity-description"
          name="description"
          className="textarea"
          rows={5}
          placeholder={meta.descriptionPlaceholder}
          required
          minLength={LIMITS.descriptionMin}
          maxLength={LIMITS.descriptionMax}
          defaultValue={values?.description ?? ""}
          aria-invalid={Boolean(getError(state, "description"))}
          aria-describedby={
            getError(state, "description") ? "activity-description-error" : "activity-description-hint"
          }
        />
        {getError(state, "description") ? (
          <FieldError id="activity-description-error" message={getError(state, "description")} />
        ) : (
          <p id="activity-description-hint" className="hint">
            Что будете делать, что взять с собой и как вас узнать. До 2000 символов.
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="activity-category" className="label">
            Категория
          </label>
          <select
            id="activity-category"
            name="category"
            className="select"
            required
            defaultValue={values?.category ?? initialCategory ?? "board_games"}
            aria-invalid={Boolean(getError(state, "category"))}
            aria-describedby={getError(state, "category") ? "activity-category-error" : undefined}
          >
            {CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
          <FieldError id="activity-category-error" message={getError(state, "category")} />
        </div>

        <div>
          <label htmlFor="activity-city" className="label">
            Город
          </label>
          <input
            id="activity-city"
            name="city"
            type="text"
            className="input"
            list="activity-city-options"
            placeholder="Например, Москва"
            required
            minLength={LIMITS.cityMin}
            maxLength={LIMITS.cityMax}
            defaultValue={values?.city ?? DEFAULT_CITY}
            aria-invalid={Boolean(getError(state, "city"))}
            aria-describedby={getError(state, "city") ? "activity-city-error" : undefined}
          />
          <datalist id="activity-city-options">
            {cityOptions.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
          <FieldError id="activity-city-error" message={getError(state, "city")} />
        </div>

        <div>
          <label htmlFor="activity-district" className="label">
            Район или метро
          </label>
          <input
            id="activity-district"
            name="district"
            type="text"
            className="input"
            placeholder="Например, Басманный или м. Курская"
            maxLength={80}
            defaultValue={values?.district ?? ""}
            aria-invalid={Boolean(getError(state, "district"))}
            aria-describedby={
              getError(state, "district") ? "activity-district-error" : "activity-district-hint"
            }
          />
          {getError(state, "district") ? (
            <FieldError id="activity-district-error" message={getError(state, "district")} />
          ) : (
            <p id="activity-district-hint" className="hint">
              Необязательно. Помогает найти встречи рядом с вами.
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="activity-date" className="label">
            Дата
          </label>
          <input
            id="activity-date"
            name="date"
            type="date"
            className="input"
            required
            min={minDate}
            defaultValue={values?.date ?? defaultDate}
            aria-invalid={Boolean(dateTimeError)}
            aria-describedby={dateTimeError ? "activity-datetime-error" : "activity-datetime-hint"}
          />
        </div>
        <div>
          <label htmlFor="activity-time" className="label">
            Время
          </label>
          <input
            id="activity-time"
            name="time"
            type="time"
            className="input"
            required
            defaultValue={values?.time ?? "19:00"}
            aria-invalid={Boolean(dateTimeError)}
            aria-describedby={dateTimeError ? "activity-datetime-error" : "activity-datetime-hint"}
          />
        </div>
      </div>
      {dateTimeError ? (
        <p id="activity-datetime-error" className="field-error -mt-3" role="alert">
          <CalendarDays size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          {dateTimeError}
        </p>
      ) : (
        <p id="activity-datetime-hint" className="hint -mt-3">
          Время указывается по часовому поясу {timeZone}. Создать можно минимум через 15 минут.
        </p>
      )}

      <div>
        <label htmlFor="activity-place" className="label">
          Место
        </label>
        <input
          id="activity-place"
          name="place"
          type="text"
          className="input"
          placeholder={meta.placePlaceholder}
          required
          minLength={LIMITS.placeMin}
          maxLength={LIMITS.placeMax}
          defaultValue={values?.place ?? ""}
          aria-invalid={Boolean(getError(state, "place"))}
          aria-describedby={getError(state, "place") ? "activity-place-error" : "activity-place-hint"}
        />
        {getError(state, "place") ? (
          <FieldError id="activity-place-error" message={getError(state, "place")} />
        ) : (
          <p id="activity-place-hint" className="hint">
            <MapPin size={13} className="mr-1 inline text-accent" aria-hidden="true" />
            Только общественные места: кафе, парки, библиотеки, спортзалы. Домашние адреса не
            указывайте.
          </p>
        )}
      </div>

      {kind === "meetup" ? (
        <div className="space-y-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="activity-max" className="label">
                Сколько человек нужно
              </label>
              <input
                id="activity-max"
                name="maxParticipants"
                type="number"
                className="input"
                required
                min={LIMITS.participantsMin}
                max={LIMITS.participantsMax}
                step={1}
                defaultValue={values?.maxParticipants || String(LIMITS.defaultMaxParticipants)}
                aria-invalid={Boolean(getError(state, "maxParticipants"))}
                aria-describedby={
                  getError(state, "maxParticipants") ? "activity-max-error" : "activity-max-hint"
                }
              />
              {getError(state, "maxParticipants") ? (
                <FieldError id="activity-max-error" message={getError(state, "maxParticipants")} />
              ) : (
                <p id="activity-max-hint" className="hint">
                  От 2 до 50 человек, включая вас как организатора.
                </p>
              )}
            </div>
            <div>
              <label htmlFor="activity-min" className="label">
                Минимум участников
              </label>
              <input
                id="activity-min"
                name="minParticipants"
                type="number"
                className="input"
                required
                min={LIMITS.participantsMin}
                max={LIMITS.participantsMax}
                step={1}
                defaultValue={values?.minParticipants || String(MIN_PARTICIPANTS_DEFAULT)}
                aria-invalid={Boolean(getError(state, "minParticipants"))}
                aria-describedby={
                  getError(state, "minParticipants") ? "activity-min-error" : "activity-min-hint"
                }
              />
              {getError(state, "minParticipants") ? (
                <FieldError
                  id="activity-min-error"
                  message={getError(state, "minParticipants")}
                />
              ) : (
                <p id="activity-min-hint" className="hint">
                  Минимум для встречи. Если к ней останется меньше людей, чем нужно, — за 4 часа до
                  начала она отменится сама, а участники получат уведомление.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div>
          <label htmlFor="activity-source-url" className="label">
            Ссылка на событие или билеты
          </label>
          <input
            id="activity-source-url"
            name="sourceUrl"
            type="url"
            className="input"
            placeholder="https://example.com/event"
            required
            maxLength={LIMITS.sourceUrlMax}
            defaultValue={values?.sourceUrl ?? ""}
            aria-invalid={Boolean(getError(state, "sourceUrl"))}
            aria-describedby={
              getError(state, "sourceUrl") ? "activity-source-error" : "activity-source-hint"
            }
          />
          {getError(state, "sourceUrl") ? (
            <FieldError id="activity-source-error" message={getError(state, "sourceUrl")} />
          ) : (
            <p id="activity-source-hint" className="hint">
              Ссылка на официальную страницу события или билеты — по ней участники увидят детали.
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--border)" }}>
        <Link href="/" className="btn btn-ghost">
          Отмена
        </Link>
        <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
          <Sparkles size={18} aria-hidden="true" />
          {pending
            ? kind === "event"
              ? "Добавляем событие…"
              : "Создаём встречу…"
            : meta.createLabel}
          {!pending && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </div>
    </form>
  );
}
