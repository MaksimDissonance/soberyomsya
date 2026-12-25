import type { Db } from "@/lib/db";
import { DEFAULT_THEME, isThemeId, type ThemeId } from "@/lib/constants";
import { requireAdminActor } from "@/lib/auth/actors";
import { validationError } from "@/lib/forms";
import { themeSchema } from "@/lib/validation";

export function getTheme(db: Db): ThemeId {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'theme'").get() as
    | { value: string }
    | undefined;
  return row && isThemeId(row.value) ? row.value : DEFAULT_THEME;
}

export function setTheme(
  db: Db,
  actorId: string | null | undefined,
  rawTheme: string,
  now: Date = new Date(),
): ThemeId {
  requireAdminActor(db, actorId);
  const parsed = themeSchema.safeParse(rawTheme);
  if (!parsed.success) {
    throw validationError({ theme: parsed.error.issues[0]?.message ?? "Неизвестная тема" });
  }
  db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES ('theme', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(parsed.data, now.toISOString());
  return parsed.data;
}
