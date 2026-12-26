import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { ru } from "date-fns/locale";
import { capitalize } from "./utils";

export const DEFAULT_TIMEZONE = "Europe/Moscow";

export function getAppTimezone(): string {
  return process.env.APP_TIMEZONE?.trim() || DEFAULT_TIMEZONE;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDateString(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidTimeString(value: string): boolean {
  return TIME_RE.test(value);
}

/**
 * Переводит местные дату и время в UTC. Возвращает null для несуществующих
 * дат и времени, которое не существует в часовом поясе из-за перехода на летнее время.
 */
export function localDateTimeToUtc(
  date: string,
  time: string,
  timeZone = getAppTimezone(),
): Date | null {
  if (!isValidDateString(date) || !isValidTimeString(time)) return null;
  const utc = fromZonedTime(`${date}T${time}:00`, timeZone);
  if (Number.isNaN(utc.getTime())) return null;
  if (
    formatInTimeZone(utc, timeZone, "yyyy-MM-dd") !== date ||
    formatInTimeZone(utc, timeZone, "HH:mm") !== time
  ) {
    return null;
  }
  return utc;
}

export function dateStringInTimezone(date: Date | string, timeZone = getAppTimezone()): string {
  return formatInTimeZone(new Date(date), timeZone, "yyyy-MM-dd");
}

export function timeStringInTimezone(date: Date | string, timeZone = getAppTimezone()): string {
  return formatInTimeZone(new Date(date), timeZone, "HH:mm");
}

export function formatDateInput(iso: string, timeZone = getAppTimezone()): string {
  return dateStringInTimezone(iso, timeZone);
}

export function formatTimeInput(iso: string, timeZone = getAppTimezone()): string {
  return timeStringInTimezone(iso, timeZone);
}

export function addDaysToDateString(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year!, month! - 1, day! + days));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(
    shifted.getUTCDate(),
  ).padStart(2, "0")}`;
}

export function localDateRangeToUtc(
  date: string,
  timeZone = getAppTimezone(),
): { start: string; end: string } | null {
  if (!isValidDateString(date)) return null;
  const start = fromZonedTime(`${date}T00:00:00`, timeZone);
  const end = fromZonedTime(`${addDaysToDateString(date, 1)}T00:00:00`, timeZone);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function todayInAppTimezone(now: Date = new Date(), timeZone = getAppTimezone()): string {
  return dateStringInTimezone(now, timeZone);
}

/** Ближайшие выходные (суббота 00:00 — понедельник 00:00) в часовом поясе приложения. */
export function weekendRangeUtc(
  now: Date = new Date(),
  timeZone = getAppTimezone(),
): { start: string; end: string } {
  const today = dateStringInTimezone(now, timeZone);
  const isoWeekday = Number(formatInTimeZone(now, timeZone, "i")); // 1 = понедельник … 7 = воскресенье
  let saturday: string;
  if (isoWeekday === 6) saturday = today;
  else if (isoWeekday === 7) saturday = addDaysToDateString(today, -1);
  else saturday = addDaysToDateString(today, 6 - isoWeekday);
  const monday = addDaysToDateString(saturday, 2);
  return {
    start: fromZonedTime(`${saturday}T00:00:00`, timeZone).toISOString(),
    end: fromZonedTime(`${monday}T00:00:00`, timeZone).toISOString(),
  };
}

export function formatCardDate(iso: string, timeZone = getAppTimezone()): string {
  const datePart = formatInTimeZone(new Date(iso), timeZone, "d MMM", { locale: ru }).replace(/\.$/, "");
  const weekday = formatInTimeZone(new Date(iso), timeZone, "EEEEEE", { locale: ru });
  const time = formatInTimeZone(new Date(iso), timeZone, "HH:mm");
  return `${datePart}, ${weekday} · ${time}`;
}

export function formatFullDate(iso: string, timeZone = getAppTimezone()): string {
  const formatted = formatInTimeZone(
    new Date(iso),
    timeZone,
    "EEEE, d MMMM yyyy · HH:mm",
    { locale: ru },
  );
  return capitalize(formatted);
}

export function formatShortDate(iso: string, timeZone = getAppTimezone()): string {
  return formatInTimeZone(new Date(iso), timeZone, "d MMM yyyy, HH:mm", { locale: ru }).replace(
    /\./,
    "",
  );
}

export function formatMonthYear(iso: string, timeZone = getAppTimezone()): string {
  return formatInTimeZone(new Date(iso), timeZone, "LLLL yyyy", { locale: ru });
}

export function formatMessageTime(
  iso: string,
  timeZone = getAppTimezone(),
  now: Date = new Date(),
): string {
  const messageDate = dateStringInTimezone(iso, timeZone);
  const today = dateStringInTimezone(now, timeZone);
  if (messageDate === today) {
    return formatInTimeZone(new Date(iso), timeZone, "HH:mm");
  }
  const yesterday = dateStringInTimezone(
    new Date(now.getTime() - 24 * 60 * 60 * 1000),
    timeZone,
  );
  if (messageDate === yesterday) {
    return `вчера, ${formatInTimeZone(new Date(iso), timeZone, "HH:mm")}`;
  }
  return formatInTimeZone(new Date(iso), timeZone, "d MMM, HH:mm", { locale: ru }).replace(
    ".,",
    ",",
  );
}
