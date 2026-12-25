export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeCity(value: string): string {
  const normalized = normalizeWhitespace(value);
  if (!normalized) return normalized;
  return normalized
    .split("-")
    .map((part) => (part ? part.charAt(0).toLocaleUpperCase("ru-RU") + part.slice(1) : part))
    .join("-");
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0]!)[0] ?? "?";
  if (parts.length === 1) return first.toLocaleUpperCase("ru-RU");
  const last = Array.from(parts[parts.length - 1]!)[0] ?? "";
  return `${first}${last}`.toLocaleUpperCase("ru-RU");
}

const FALLBACK_AVATAR_BACKGROUNDS = [
  "#2563EB",
  "#7C3AED",
  "#DB2777",
  "#EA580C",
  "#059669",
  "#0891B2",
  "#4F46E5",
  "#B45309",
];

export function fallbackAvatarColor(seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  }
  return FALLBACK_AVATAR_BACKGROUNDS[Math.abs(hash) % FALLBACK_AVATAR_BACKGROUNDS.length]!;
}

export function pluralRu(count: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function seatsLeftLabel(seatsLeft: number): string {
  return `${seatsLeft} ${pluralRu(seatsLeft, "свободное место", "свободных места", "свободных мест")}`;
}

export function goingLabel(count: number): string {
  return `${count} ${pluralRu(count, "идёт", "идут", "идут")}`;
}

export function peopleCountLabel(count: number): string {
  return `${count} ${pluralRu(count, "человек", "человека", "человек")}`;
}

export function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLocaleUpperCase("ru-RU") + value.slice(1);
}
