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
  const districtRaw = firstValue(searchParams.district);
  const dateRaw = firstValue(searchParams.date);
  const whenRaw = firstValue(searchParams.when);

  const date = dateRaw && isValidDateString(dateRaw) ? dateRaw : null;
  const when = !date && (whenRaw === "today" || whenRaw === "weekend") ? whenRaw : null;

  return {
    type: isActivityKind(typeRaw) ? typeRaw : "all",
    category: isCategory(categoryRaw) ? categoryRaw : null,
    city: cityRaw?.trim() || null,
    district: districtRaw?.trim() || null,
    date,
    when,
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
  if (next.district) params.set("district", next.district);
  if (next.date) params.set("date", next.date);
  else if (next.when) params.set("when", next.when);
  const query = params.toString();
  return `${query ? `/?${query}` : "/"}#meetings`;
}

export function hasActiveFilters(filters: ActivityFilters): boolean {
  return (
    filters.type !== "all" ||
    Boolean(filters.category || filters.city || filters.district || filters.date || filters.when)
  );
}
