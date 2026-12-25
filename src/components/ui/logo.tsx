import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Соберёмся — на главную"
      className={cn(
        "inline-flex items-center gap-2.5 rounded-full font-extrabold tracking-[-0.04em] no-underline",
        className,
      )}
      style={{ color: "var(--ink)" }}
    >
      <span
        className="inline-flex h-9 w-9 items-center justify-center rounded-[12px]"
        style={{ background: "var(--ink)", color: "var(--bg)" }}
        aria-hidden="true"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <circle cx="9" cy="12" r="5.2" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="15" cy="12" r="5.2" stroke="var(--accent)" strokeWidth="2.2" />
        </svg>
      </span>
      {!compact && (
        <span className="text-[1.12rem] leading-none">
          Соберёмся<span style={{ color: "var(--accent)" }}>.</span>
        </span>
      )}
    </Link>
  );
}
