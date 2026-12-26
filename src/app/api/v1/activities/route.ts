import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { listCatalog } from "@/lib/activities/service";
import { parseCatalogFilters } from "@/lib/activities/filters";
import { authenticateRequest } from "@/lib/api/http";

export const dynamic = "force-dynamic";

/** Публичная афиша для мобильного приложения и внешних клиентов. */
export function GET(request: NextRequest) {
  const input: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    input[key] = value;
  });
  const filters = parseCatalogFilters(input);
  const viewerId = authenticateRequest(request)?.user.id ?? null;
  try {
    const catalog = listCatalog(getDb(), filters, viewerId, new Date());
    return NextResponse.json(
      {
        activities: catalog.activities,
        cities: catalog.cities,
        districts: catalog.districts,
        totalUpcoming: catalog.totalUpcoming,
        featured: catalog.featured,
        filters,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("GET /api/v1/activities failed:", error);
    return NextResponse.json({ error: "Не удалось загрузить афишу." }, { status: 500 });
  }
}
