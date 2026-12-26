export const colors = {
  bg: "#F7F8FA",
  surface: "#FFFFFF",
  surface2: "#F1F3F6",
  ink: "#101114",
  muted: "#667085",
  border: "#E4E7EC",
  accent: "#2563EB",
  accentSoft: "#EAF1FF",
  accentSoftInk: "#1D4ED8",
  successBg: "#ECFDF3",
  successInk: "#067647",
  danger: "#B42318",
  dangerBg: "#FEF3F2",
  warningBg: "#FFF6E5",
  warningInk: "#9A5B00",
  neutralBg: "#F1F3F6",
  neutralInk: "#475467",
} as const;

export const categoryLabels: Record<string, string> = {
  board_games: "Настольные игры",
  walks: "Прогулки",
  sport: "Спорт",
  culture: "Культура",
  creativity: "Творчество",
  learning: "Обучение",
  other: "Другое",
};

export const availabilityMeta: Record<string, { label: string; tone: keyof typeof tones }> = {
  recruiting: { label: "Набирается", tone: "warning" },
  confirmed: { label: "Состоится", tone: "success" },
  full: { label: "Мест нет", tone: "neutral" },
  finished: { label: "Завершена", tone: "neutral" },
  cancelled: { label: "Отменена", tone: "danger" },
};

export const tones = {
  accent: { bg: colors.accentSoft, fg: colors.accentSoftInk },
  success: { bg: colors.successBg, fg: colors.successInk },
  warning: { bg: colors.warningBg, fg: colors.warningInk },
  danger: { bg: colors.dangerBg, fg: colors.danger },
  neutral: { bg: colors.neutralBg, fg: colors.neutralInk },
} as const;

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      weekday: "short",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Moscow",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function participantsLabel(count: number, max: number | null): string {
  if (max !== null) return `${count} из ${max} идут`;
  return `${count} ${plural(count, "идёт", "идут", "идут")}`;
}
