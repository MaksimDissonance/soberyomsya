import type { Db } from "@/lib/db";
import type { UserRole } from "@/lib/constants";
import type { CurrentUser, PublicUser } from "@/lib/types";
import { AppError } from "@/lib/errors";

export interface ActorRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  bio: string;
  avatar_config: string;
  avatar_image: string | null;
  role: UserRole;
  banned_at: string | null;
  verified_organizer_at?: string | null;
  created_at: string;
}

export interface PublicUserRow {
  id: string;
  display_name: string;
  avatar_config: string;
  avatar_image?: string | null;
}

export function getActorById(db: Db, id: string): ActorRow | undefined {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) as ActorRow | undefined;
}

export function requireActiveActor(db: Db, actorId: string | null | undefined): ActorRow {
  if (!actorId) throw new AppError("UNAUTHENTICATED", "Войдите, чтобы продолжить.");
  const actor = getActorById(db, actorId);
  if (!actor || actor.banned_at) {
    throw new AppError("UNAUTHENTICATED", "Войдите, чтобы продолжить.");
  }
  return actor;
}

export function requireCompleteActor(db: Db, actorId: string | null | undefined): ActorRow {
  const actor = requireActiveActor(db, actorId);
  if (!actor.display_name.trim()) {
    throw new AppError("FORBIDDEN", "Сначала заполните профиль.");
  }
  return actor;
}

export function requireAdminActor(db: Db, actorId: string | null | undefined): ActorRow {
  const actor = requireCompleteActor(db, actorId);
  if (actor.role !== "admin") {
    throw new AppError("FORBIDDEN", "Недостаточно прав.");
  }
  return actor;
}

export function toCurrentUser(actor: ActorRow): CurrentUser {
  return {
    id: actor.id,
    email: actor.email,
    displayName: actor.display_name,
    bio: actor.bio,
    avatarConfig: actor.avatar_config || null,
    avatarImage: actor.avatar_image || null,
    role: actor.role,
  };
}

export function toPublicUser(row: {
  id: string;
  display_name: string;
  avatar_config: string | null;
  avatar_image?: string | null;
}): PublicUser {
  return {
    id: row.id,
    displayName: row.display_name,
    avatarConfig: row.avatar_config || null,
    avatarImage: row.avatar_image || null,
  };
}
