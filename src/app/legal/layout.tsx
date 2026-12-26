import type { ReactNode } from "react";
import Link from "next/link";

const LINKS = [
  { href: "/legal/terms", label: "Пользовательское соглашение" },
  { href: "/legal/privacy", label: "Политика конфиденциальности" },
  { href: "/legal/rules", label: "Правила встреч и безопасности" },
];

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-page max-w-3xl py-8 sm:py-10">
      <nav className="chip-scroll mb-6" aria-label="Юридические документы">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="chip no-underline">
            {link.label}
          </Link>
        ))}
      </nav>
      <article className="card p-6 sm:p-8">{children}</article>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        Редакция от 26 декабря 2026 года. Документы действуют для сервиса «Соберёмся».
      </p>
    </div>
  );
}
