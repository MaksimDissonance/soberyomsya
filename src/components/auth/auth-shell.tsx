import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Logo } from "@/components/ui/logo";

export function AuthShell({
  title,
  subtitle,
  asideTitle,
  asideText,
  points,
  children,
}: {
  title: string;
  subtitle: string;
  asideTitle: string;
  asideText: string;
  points: string[];
  children: ReactNode;
}) {
  return (
    <div className="container-page py-8 sm:py-12">
      <div className="auth-panel mx-auto grid max-w-5xl overflow-hidden lg:grid-cols-[0.92fr_1.08fr]">
        <aside className="relative hidden flex-col justify-between gap-12 overflow-hidden p-9 lg:flex">
          <div
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-40 blur-3xl"
            style={{ background: "var(--accent-gradient)" }}
            aria-hidden="true"
          />
          <span className="relative text-2xl font-extrabold tracking-[-0.04em] text-ink">
            Соберёмся<span style={{ color: "var(--accent)" }}>.</span>
          </span>
          <div className="relative">
            <p className="text-[2.35rem] font-extrabold leading-[1.04] tracking-[-0.04em] text-ink">
              {asideTitle}
            </p>
            <p className="mt-4 max-w-sm text-[0.98rem] leading-relaxed text-muted">{asideText}</p>
            <ul className="mt-7 space-y-2.5 text-sm font-semibold text-ink">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span
                    className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                    style={{ background: "var(--accent-soft)", color: "var(--accent-soft-ink)" }}
                    aria-hidden="true"
                  >
                    <Check size={13} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-xs text-muted">
            Встречайтесь в общественных местах и берегите друг друга.
          </p>
        </aside>

        <div className="bg-surface p-6 sm:p-10">
          <div className="mb-7 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[2.1rem]">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
