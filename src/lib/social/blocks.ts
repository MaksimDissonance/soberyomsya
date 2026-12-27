import type { Db } from "@/lib/db";
import type { BlockedUserItem } from "@/lib/types";
import { AppError } from "@/lib/errors";
import { requireCompleteActor, getActorById } from "@/lib/auth/actors";
import { logAudit } from "@/lib/audit/service";

export function isBlockedBetween(db: Db, userId: string, otherUserId: string): boolean {
  if (userId === otherUserId) return false;
  const row = db
    .prepare(
      `SELECT 1 AS found FROM user_blocks
       WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
       LIMIT 1`,
    )
    .get(userId, otherUserId, otherUserId, userId);
  return Boolean(row);
}

export function getBlockedIdsFor(db: Db, userId: string): Set<string> {
  const rows = db
    .prepare(
      `SELECT blocked_id AS user_id FROM user_blocks WHERE blocker_id = ?
       UNION
       SELECT blocker_id AS user_id FROM user_blocks WHERE blocked_id = ?`,
    )
    .all(userId, userId) as Array<{ user_id: string }>;
  return new Set(rows.map((row) => row.user_id));
}

export function getViewerBlockedIds(db: Db, viewerId: string | null | undefined): Set<string> {
  if (!viewerId) return new Set();
  const viewer = getActorById(db, viewerId);
  if (!viewer || viewer.banned_at || viewer.role === "admin") return new Set();
  return getBlockedIdsFor(db, viewerId);
}

export function hasBlockWithAnyParticipant(
  db: Db,
  activityId: string,
  userId: string,
): boolean {
  const row = db
    .prepare(
      `SELECT 1 AS found
       FROM participants p
       JOIN user_blocks b
         ON (b.blocker_id = ? AND b.blocked_id = p.user_id)
         OR (b.blocker_id = p.user_id AND b.blocked_id = ?)
       WHERE p.activity_id = ? AND p.user_id <> ?
       LIMIT 1`,
    )
    .get(userId, userId, activityId, userId);
  return Boolean(row);
}

export function hasBlockedUserDirectly(db: Db, blockerId: string, blockedId: string): boolean {
  return Boolean(
    db
      .prepare("SELECT 1 AS found FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?")
      .get(blockerId, blockedId),
  );
}

function hasSharedUpcomingActivity(db: Db, userIdA: string, userIdB: string, nowIso: string): boolean {
  return Boolean(
    db
      .prepare(
        `SELECT 1 AS found
         FROM participants p1
         JOIN participants p2 ON p2.activity_id = p1.activity_id AND p2.user_id = ?
         JOIN activities a ON a.id = p1.activity_id
         WHERE p1.user_id = ?
           AND a.status = 'active'
           AND a.hidden_at IS NULL
           AND a.starts_at > ?
         LIMIT 1`,
      )
      .get(userIdB, userIdA, nowIso),
  );
}

export function blockUser(
  db: Db,
  actorId: string | null | undefined,
  targetUserId: string,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  if (actor.id === targetUserId) {
    throw new AppError("VALIDATION", "Нельзя заблокировать самого себя.");
  }
  const target = getActorById(db, targetUserId);
  if (!target || target.banned_at) {
    throw new AppError("NOT_FOUND", "Пользователь не найден.");
  }
  if (hasBlockedUserDirectly(db, actor.id, target.id)) return;
  if (hasSharedUpcomingActivity(db, actor.id, target.id, now.toISOString())) {
    throw new AppError(
      "CONFLICT",
      "Вы вместе участвуете в активной встрече или событии. Сначала выйдите из неё, затем заблокируйте пользователя.",
    );
  }
  db.prepare(
    "INSERT INTO user_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)",
  ).run(actor.id, target.id, now.toISOString());
  logAudit(db, {
    actorId: actor.id,
    action: "user.block",
    targetType: "user",
    targetId: target.id,
    summary: `${actor.display_name || actor.email} заблокировал(а) пользователя ${target.display_name || target.email}`,
    now,
  });
}

export function unblockUser(
  db: Db,
  actorId: string | null | undefined,
  targetUserId: string,
  now: Date = new Date(),
): void {
  const actor = requireCompleteActor(db, actorId);
  const target = getActorById(db, targetUserId);
  const result = db
    .prepare("DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?")
    .run(actor.id, targetUserId);
  if (result.changes > 0) {
    logAudit(db, {
      actorId: actor.id,
      action: "user.unblock",
      targetType: "user",
      targetId: targetUserId,
      summary: `${actor.display_name || actor.email} разблокировал(а) пользователя ${target?.display_name || target?.email || targetUserId}`,
      now,
    });
  }
}

export function listBlockedUsers(db: Db, actorId: string | null | undefined): BlockedUserItem[] {
  const actor = requireCompleteActor(db, actorId);
  const rows = db
    .prepare(
      `SELECT u.id, u.display_name, u.avatar_config, u.avatar_image, ub.created_at AS blocked_at
       FROM user_blocks ub
       JOIN users u ON u.id = ub.blocked_id
       WHERE ub.blocker_id = ?
       ORDER BY ub.created_at DESC`,
    )
    .all(actor.id) as Array<{
    id: string;
    display_name: string;
    avatar_config: string | null;
    avatar_image: string | null;
    blocked_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    displayName: row.display_name,
    avatarConfig: row.avatar_config || null,
    avatarImage: row.avatar_image || null,
    blockedAt: row.blocked_at,
  }));
}
