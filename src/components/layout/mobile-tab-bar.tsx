"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CalendarDays, Home, Plus, UserRound } from "lucide-react";

const HIDDEN_PREFIXES = [
  "/activities",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/welcome",
  "/admin",
];

export function MobileTabBar({
  user,
}: {
  user: { displayName: string; avatarConfig: string | null; avatarImage?: string | null } | null;
}) {
  const pathname = usePathname();
  if (HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return null;
  }

  return (
    <nav className="mobile-tab-bar lg:hidden" aria-label="Мобильная навигация">
      <div className="grid w-full max-w-md grid-cols-4 items-end gap-1">
        <TabLink href="/" label="Афиша" active={pathname === "/"}>
          <Home size={21} aria-hidden="true" />
        </TabLink>

        <Link
          href="/activities/new"
          className="flex flex-col items-center gap-1 text-[0.7rem] font-semibold text-ink no-underline"
        >
          <span
            className="inline-flex h-11 w-11 items-center justify-center rounded-full shadow-md"
            style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
          >
            <Plus size={23} aria-hidden="true" />
          </span>
          <span>Создать</span>
        </Link>

        <TabLink
          href={user ? "/me#meetings" : "/login?next=/me"}
          label="Мои"
          active={false}
        >
          <CalendarDays size={21} aria-hidden="true" />
        </TabLink>

        <TabLink
          href={user ? "/me" : "/login?next=/me"}
          label="Профиль"
          active={pathname === "/me" || pathname.startsWith("/me/")}
        >
          <UserRound size={21} aria-hidden="true" />
        </TabLink>
      </div>
    </nav>
  );
}

function TabLink({
  href,
  label,
  active,
  children,
}: {
  href: string;
  label: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 text-[0.7rem] font-semibold no-underline transition-colors"
      style={{
        color: active ? "var(--accent)" : "var(--muted)",
        background: active ? "var(--accent-soft)" : "transparent",
      }}
    >
      {children}
      <span>{label}</span>
    </Link>
  );
}
