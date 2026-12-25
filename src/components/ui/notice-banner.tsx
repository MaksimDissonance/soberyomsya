import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "success" | "error" | "info" | "warning";

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
} as const;

export function NoticeBanner({
  children,
  tone = "success",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const Icon = ICONS[tone];
  return (
    <div
      className={cn("banner", `banner-${tone}`, className)}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
