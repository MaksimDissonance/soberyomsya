import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Простая проверка живости для мониторинга: приложение и SQLite отвечают. */
export function GET() {
  try {
    const row = getDb().prepare("SELECT 1 AS ok").get() as { ok: number } | undefined;
    if (row?.ok !== 1) throw new Error("db check failed");
    return Response.json(
      { ok: true, db: "ok", time: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { ok: false, db: "error", time: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
