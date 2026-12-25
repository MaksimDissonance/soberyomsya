import type { ActivityFilters } from "@/lib/types";
import { isActivityKind, isCategory } from "@/lib/constants";
import { isValidDateString } from "@/lib/time";

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseCatalogFilters(
  searchParams: Record<string, string | string[] | undefined>,
): ActivityFilters {
  const typeRaw = firstValue(searchParams.type);
  const categoryRaw = firstValue(searchParams.category);
  const cityRaw = firstValue(searchParams.city);
  const dateRaw = firstValue(searchParams.date);

  return {
    type: isActivityKind(typeRaw) ? typeRaw : "all",
    category: isCategory(categoryRaw) ? categoryRaw : null,
    city: cityRaw?.trim() || null,
    date: dateRaw && isValidDateString(dateRaw) ? dateRaw : null,
  };
}

export function buildCatalogHref(
  filters: ActivityFilters,
  overrides: Partial<ActivityFilters> = {},
): string {
  const next: ActivityFilters = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (next.type !== "all") params.set("type", next.type);
  if (next.category) params.set("category", next.category);
  if (next.city) params.set("city", next.city);
  if (next.date) params.set("date", next.date);
  const query = params.toString();
  return `${query ? `/?${query}` : "/"}#meetings`;
}

export function hasActiveFilters(filters: ActivityFilters): boolean {
  return filters.type !== "all" || Boolean(filters.category || filters.city || filters.date);
}
