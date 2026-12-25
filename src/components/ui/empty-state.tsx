import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border border-dashed px-6 py-12 text-center",
        className,
      )}
      style={{ borderColor: "var(--border)", background: "color-mix(in srgb, var(--surface) 65%, transparent)" }}
    >
      {icon && (
        <span
          className="inline-flex h-12 w-12 items-center justify-center rounded-full"
          style={{ background: "var(--accent-soft)", color: "var(--accent-soft-ink)" }}
          aria-hidden="true"
        >
          {icon}
        </span>
      )}
      <h3 className="text-lg font-extrabold" style={{ color: "var(--ink)" }}>
        {title}
      </h3>
      {description && (
        <p className="max-w-md text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
          {description}
        </p>
      )}
      {action && <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
