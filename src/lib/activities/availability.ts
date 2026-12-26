import type { ActivityKind } from "@/lib/constants";

export const MIN_PARTICIPANTS_DEFAULT = 2;
export const AUTO_CANCEL_BEFORE_HOURS = 4;
export const REMINDER_FIRST_HOURS = 24;
export const REMINDER_SECOND_HOURS = 2;

export type ActivityAvailability = "recruiting" | "confirmed" | "full" | "finished" | "cancelled";

export interface ActivityAvailabilityInput {
  kind: ActivityKind;
  status: "active" | "cancelled";
  startsAt: string;
  participantsCount: number;
  maxParticipants: number | null;
  minParticipants: number | null;
}

/**
 * Простой статус встречи для карточки и страницы:
 * recruiting — до минимума ещё не набралось; confirmed — минимум есть; full — мест нет;
 * cancelled/finished — по статусу или времени.
 */
export function getActivityAvailability(
  activity: ActivityAvailabilityInput,
  now: Date | string = new Date(),
): ActivityAvailability {
  if (activity.status === "cancelled") return "cancelled";
  const nowMs = typeof now === "string" ? new Date(now).getTime() : now.getTime();
  if (new Date(activity.startsAt).getTime() <= nowMs) return "finished";

  if (activity.maxParticipants !== null && activity.participantsCount >= activity.maxParticipants) {
    return "full";
  }
  if (
    activity.kind === "meetup" &&
    activity.minParticipants !== null &&
    activity.participantsCount < activity.minParticipants
  ) {
    return "recruiting";
  }
  return "confirmed";
}

export function getAvailabilityLabel(
  kind: ActivityKind,
  availability: ActivityAvailability,
): string {
  switch (availability) {
    case "cancelled":
      return kind === "meetup" ? "Отменена" : "Отменено";
    case "finished":
      return kind === "meetup" ? "Завершена" : "Завершено";
    case "recruiting":
      return "Набирается";
    case "full":
      return kind === "meetup" ? "Мест нет" : "Аншлаг";
    case "confirmed":
    default:
      return kind === "meetup" ? "Состоится" : "Открыто";
  }
}

export function availabilityBadgeTone(
  availability: ActivityAvailability,
): "accent" | "success" | "warning" | "danger" | "neutral" {
  switch (availability) {
    case "recruiting":
      return "warning";
    case "confirmed":
      return "success";
    case "full":
      return "neutral";
    case "cancelled":
      return "danger";
    default:
      return "neutral";
  }
}
