"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/reports", label: "Жалобы" },
  { href: "/admin/users", label: "Пользователи" },
  { href: "/admin/design", label: "Дизайн" },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="chip-scroll" aria-label="Разделы админки">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className="admin-tab"
          data-active={pathname === tab.href || pathname.startsWith(`${tab.href}/`)}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
