export const YM_GOALS = {
  registration: "registration",
  joinActivity: "join_activity",
  createActivity: "create_activity",
  shareActivity: "share_activity",
} as const;

export type YmGoal = (typeof YM_GOALS)[keyof typeof YM_GOALS];

const YM_GOAL_VALUES = Object.values(YM_GOALS) as readonly string[];

export function isKnownYmGoal(value: string | null | undefined): value is YmGoal {
  return typeof value === "string" && YM_GOAL_VALUES.includes(value);
}

/** Номер счётчика Яндекс.Метрики — только цифры, обычно 8–10 знаков. */
export function isValidYmCounterId(value: string | null | undefined): boolean {
  return typeof value === "string" && /^\d{4,12}$/.test(value.trim());
}

export type YmFunction = ((...args: unknown[]) => void) & { a?: unknown[]; l?: number };

declare global {
  interface Window {
    ym?: YmFunction;
    __soberyomsyaYmId?: string;
  }
}

/**
 * Отправляет цель Метрики из клиентского кода. Если счётчик не настроен,
 * функция ничего не делает — сайт продолжает работать без аналитики.
 */
export function trackYmGoal(goal: YmGoal): void {
  if (typeof window === "undefined") return;
  const counterId = window.__soberyomsyaYmId;
  if (!counterId || typeof window.ym !== "function") return;
  window.ym(counterId, "reachGoal", goal);
}
