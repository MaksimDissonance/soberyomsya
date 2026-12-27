import type { Db } from "@/lib/db";
import type { CurrentUser, ReportableUserProfile } from "@/lib/types";
import { AppError } from "@/lib/errors";
import { validationError } from "@/lib/forms";
import {
  getActorById,
  requireActiveActor,
  toCurrentUser,
} from "@/lib/auth/actors";
import { parseAvatarConfig, serializeAvatarConfig } from "@/lib/avatar";
import { verifyPassword } from "@/lib/auth/password";
import { profileSchema, zodFieldErrors } from "@/lib/validation";
import { listOrganizerUpcomingActivities, getOrganizerStats } from "@/lib/activities/service";
import {
  getBlockedIdsFor,
  hasBlockedUserDirectly,
} from "@/lib/social/blocks";
import { deleteAvatarFile } from "./avatar-storage";
import { logAudit } from "@/lib/audit/service";

export function updateProfile(
  db: Db,
  actorId: string | null | undefined,
  raw: { displayName: string; bio: string; avatarConfig: string },
  _now: Date = new Date(),
): CurrentUser {
  void _now;
  const actor = requireActiveActor(db, actorId);
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) throw validationError(zodFieldErrors(parsed.error));

  const avatar = parseAvatarConfig(parsed.data.avatarConfig);
  if (!avatar) {
    throw validationError({ avatarConfig: "Некорректная конфигурация аватара" });
  }
  const serialized = serializeAvatarConfig(avatar);
  db.prepare(
    "UPDATE users SET display_name = ?, bio = ?, avatar_config = ? WHERE id = ?",
  ).run(parsed.data.displayName, parsed.data.bio, serialized, actor.id);

  const updated = getActorById(db, actor.id);
  if (!updated) throw new AppError("NOT_FOUND", "Пользователь не найден.");
  return toCurrentUser(updated);
}

export function getPublicProfile(
  db: Db,
  targetUserId: string,
  viewerId: string | null = null,
  now: Date = new Date(),
): ReportableUserProfile | null {
  const target = getActorById(db, targetUserId);
  if (!target) return null;

  const viewerRow = viewerId ? getActorById(db, viewerId) : undefined;
  const viewerActive = Boolean(viewerRow && !viewerRow.banned_at);
  const viewerIsAdmin = Boolean(viewerActive && viewerRow?.role === "admin");
  const isSelf = Boolean(viewerActive && viewerRow?.id === target.id);

  if (target.banned_at && !viewerIsAdmin) return null;
  if (
    viewerActive &&
    viewerRow &&
    !viewerIsAdmin &&
    !isSelf &&
    (hasBlockedUserDirectly(db, viewerRow.id, target.id) ||
      hasBlockedUserDirectly(db, target.id, viewerRow.id))
  ) {
    return null;
  }

  const hasBlocked = Boolean(
    viewerActive &&
      viewerRow &&
      !isSelf &&
      hasBlockedUserDirectly(db, viewerRow.id, target.id),
  );
  const hasReported = Boolean(
    viewerActive &&
      viewerRow &&
      !isSelf &&
      db
        .prepare(
          `SELECT 1 AS found FROM reports
           WHERE reporter_id = ? AND target_type = 'user' AND target_user_id = ?`,
        )
        .get(viewerRow.id, target.id),
  );

  const activities = listOrganizerUpcomingActivities(
    db,
    target.id,
    viewerActive && viewerRow ? viewerRow.id : null,
    viewerIsAdmin,
    now,
  );

  return {
    id: target.id,
    displayName: target.display_name,
    bio: target.bio,
    avatarConfig: target.avatar_config || null,
    avatarImage: target.avatar_image || null,
    createdAt: target.created_at,
    bannedAt: target.banned_at,
    role: target.role,
    organizerStats: getOrganizerStats(db, target.id, now),
    activities,
    viewer: {
      isSelf,
      isAdmin: viewerIsAdmin,
      hasBlocked,
      hasReported,
    },
  };
}

export function getBlockedIdsForViewer(db: Db, viewerId: string): Set<string> {
  return getBlockedIdsFor(db, viewerId);
}

/**
 * Удаляет аккаунт и связанные с ним данные (встречи, сообщения, жалобы, блокировки)
 * после подтверждения паролем. Действие необратимо.
 */
export async function deleteAccount(
  db: Db,
  actorId: string | null | undefined,
  password: string,
): Promise<void> {
  const actor = requireActiveActor(db, actorId);
  if (!password) {
    throw validationError({ password: "Введите пароль для подтверждения" });
  }
  const valid = await verifyPassword(password, actor.password_hash);
  if (!valid) {
    throw validationError({ password: "Неверный пароль" });
  }
  if (actor.role === "admin") {
    const otherAdmins = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND id <> ? AND banned_at IS NULL")
      .get(actor.id) as { count: number };
    if (otherAdmins.count === 0) {
      throw new AppError(
        "CONFLICT",
        "Нельзя удалить единственного администратора. Сначала назначьте другого администратора.",
      );
    }
  }
  logAudit(db, {
    actorId: actor.id,
    actorName: actor.display_name,
    actorEmail: actor.email,
    action: "auth.delete_account",
    targetType: "user",
    targetId: actor.id,
    summary: `Удалён аккаунт ${actor.email}`,
  });
  db.prepare("DELETE FROM users WHERE id = ?").run(actor.id);
  if (actor.avatar_image) deleteAvatarFile(actor.avatar_image);
}
