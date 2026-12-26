export const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

export type UtmParams = Partial<Record<(typeof UTM_KEYS)[number], string>>;

function firstValue(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed.slice(0, 120) : undefined;
}

/** Достаёт UTM-метки из searchParams страницы, чтобы передать их во внутренние ссылки. */
export function extractUtm(
  searchParams: Record<string, string | string[] | undefined>,
): UtmParams {
  const utm: UtmParams = {};
  for (const key of UTM_KEYS) {
    const value = firstValue(searchParams[key]);
    if (value) utm[key] = value;
  }
  return utm;
}

/** Добавляет UTM-метки к внутреннему пути, сохраняя уже существующие query-параметры. */
export function withUtm(path: string, utm: UtmParams): string {
  const entries = Object.entries(utm).filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (entries.length === 0) return path;

  const hashIndex = path.indexOf("#");
  const beforeHash = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const [pathname, existingQuery = ""] = beforeHash.split("?");
  const params = new URLSearchParams(existingQuery);
  for (const [key, value] of entries) {
    if (!params.has(key)) params.set(key, value);
  }
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}
