import type { Db } from "@/lib/db";
import type { AuditLogItem } from "@/lib/types";
import type { AuditAction } from "./actions";
import { auditActionLabel } from "./actions";

export interface AuditInput {
  actorId?: string | null;
  actorName?: string;
  actorEmail?: string;
  action: AuditAction;
  targetType?: "user" | "activity" | "message" | "report" | "";
  targetId?: string;
  summary: string;
  now?: Date;
}

/** Пишет запись в журнал действий платформы. Не бросает исключений наружу. */
export function logAudit(db: Db, input: AuditInput): void {
  let actorName = input.actorName ?? "";
  let actorEmail = input.actorEmail ?? "";
  if (input.actorId && !actorName && !actorEmail) {
    try {
      const actor = db
        .prepare("SELECT display_name, email FROM users WHERE id = ?")
        .get(input.actorId) as { display_name: string; email: string } | undefined;
      if (actor) {
        actorName = actor.display_name;
        actorEmail = actor.email;
      }
    } catch {
      // журнал не должен ломать основное действие
    }
  }
  try {
    db.prepare(
      `INSERT INTO audit_logs
         (actor_id, actor_name, actor_email, action, target_type, target_id, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      input.actorId ?? null,
      actorName,
      actorEmail,
      input.action,
      input.targetType ?? "",
      input.targetId ?? "",
      input.summary,
      (input.now ?? new Date()).toISOString(),
    );
  } catch (error) {
    console.error("Не удалось записать действие в журнал:", error);
  }
}

export interface AuditFilters {
  action?: string | null;
  query?: string | null;
  limit?: number;
  offset?: number;
}

export function listAuditLogs(db: Db, filters: AuditFilters = {}): {
  items: AuditLogItem[];
  total: number;
} {
  const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
  const offset = Math.max(0, filters.offset ?? 0);
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filters.action) {
    where.push("action = ?");
    params.push(filters.action);
  }
  const query = filters.query?.trim();
  if (query) {
    where.push(
      "(summary LIKE ? OR actor_name LIKE ? OR actor_email LIKE ? OR action LIKE ? OR target_id LIKE ?)",
    );
    const like = `%${query}%`;
    params.push(like, like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM audit_logs ${whereSql}`)
    .get(...params) as { count: number };
  const rows = db
    .prepare(
      `SELECT id, actor_id, actor_name, actor_email, action, target_type, target_id, summary, created_at
       FROM audit_logs
       ${whereSql}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as Array<{
    id: number;
    actor_id: string | null;
    actor_name: string;
    actor_email: string;
    action: string;
    target_type: string;
    target_id: string;
    summary: string;
    created_at: string;
  }>;

  return {
    total: totalRow.count,
    items: rows.map((row) => ({
      id: row.id,
      actorId: row.actor_id,
      actorName: row.actor_name,
      actorEmail: row.actor_email,
      action: row.action,
      actionLabel: auditActionLabel(row.action),
      targetType: row.target_type,
      targetId: row.target_id,
      summary: row.summary,
      createdAt: row.created_at,
    })),
  };
}

export function listAuditActionOptions(db: Db): Array<{ action: string; label: string; count: number }> {
  const rows = db
    .prepare(
      `SELECT action, COUNT(*) AS count FROM audit_logs GROUP BY action ORDER BY count DESC, action ASC`,
    )
    .all() as Array<{ action: string; count: number }>;
  return rows.map((row) => ({
    action: row.action,
    label: auditActionLabel(row.action),
    count: row.count,
  }));
}
