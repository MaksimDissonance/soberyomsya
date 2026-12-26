/* eslint-disable @next/next/no-img-element */
import { avatarImageUrl, customAvatarUrl, parseAvatarConfig } from "@/lib/avatar";
import { cn, fallbackAvatarColor, getInitials } from "@/lib/utils";

export interface AvatarProps {
  name: string;
  avatarConfig?: string | null;
  avatarImage?: string | null;
  seed?: string;
  size?: number;
  className?: string;
  ring?: boolean;
}

export function Avatar({
  name,
  avatarConfig,
  avatarImage,
  seed,
  size = 40,
  className,
  ring = false,
}: AvatarProps) {
  const config = parseAvatarConfig(avatarConfig);
  const initials = getInitials(name);
  const hasCustomImage = Boolean(avatarImage);
  const background =
    hasCustomImage || config ? "var(--surface-2)" : fallbackAvatarColor(seed ?? (name || "guest"));
  return (
    <span
      className={cn("avatar", ring && "avatar-ring", className)}
      style={{
        width: size,
        height: size,
        background,
        fontSize: Math.max(11, Math.round(size * 0.38)),
      }}
      title={name}
      aria-hidden="true"
    >
      {hasCustomImage ? (
        <img
          src={customAvatarUrl(avatarImage!)}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      ) : config ? (
        <img
          src={avatarImageUrl(config, seed ?? name)}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      ) : (
        initials
      )}
    </span>
  );
}

export function AvatarStack({
  users,
  total,
  size = 28,
  className,
}: {
  users: Array<{
    id: string;
    displayName: string;
    avatarConfig: string | null;
    avatarImage?: string | null;
  }>;
  total: number;
  size?: number;
  className?: string;
}) {
  const shown = users.slice(0, 3);
  const rest = Math.max(0, total - shown.length);
  return (
    <span className={cn("inline-flex items-center", className)} aria-hidden="true">
      {shown.map((user, index) => (
        <span
          key={user.id}
          className={cn("inline-flex rounded-full", index > 0 && "-ml-2")}
          style={{ boxShadow: "0 0 0 2px var(--surface)" }}
        >
          <Avatar
            name={user.displayName}
            avatarConfig={user.avatarConfig}
            avatarImage={user.avatarImage}
            seed={user.id}
            size={size}
          />
        </span>
      ))}
      {rest > 0 && (
        <span
          className="-ml-2 inline-flex items-center justify-center rounded-full text-[0.7rem] font-bold"
          style={{
            width: size,
            height: size,
            background: "var(--surface-2)",
            color: "var(--muted)",
            boxShadow: "0 0 0 2px var(--surface)",
          }}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
