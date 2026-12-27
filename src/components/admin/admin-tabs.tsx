"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Обзор" },
  { href: "/admin/reports", label: "Жалобы" },
  { href: "/admin/users", label: "Пользователи" },
  { href: "/admin/activities", label: "Встречи" },
  { href: "/admin/chats", label: "Чаты" },
  { href: "/admin/audit", label: "Журнал" },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="chip-scroll" aria-label="Разделы админки">
      {TABS.map((tab) => {
        const active =
          tab.href === "/admin"
            ? pathname === "/admin"
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link key={tab.href} href={tab.href} className="admin-tab" data-active={active}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
