import { cn } from "@/lib/utils";

export function ProgressRing({
  value,
  max,
  size = 104,
  stroke = 9,
  caption,
  className,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  caption?: string;
  className?: string;
}) {
  const safeMax = Math.max(1, max);
  const clamped = Math.max(0, Math.min(value, safeMax));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (circumference * clamped) / safeMax;
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size, fontSize: Math.round(size / 4.4) }}
      role="img"
      aria-label={`${value} из ${max}${caption ? ` ${caption}` : ""}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-extrabold leading-none" style={{ color: "var(--ink)" }}>
          {value}
          <span className="font-semibold" style={{ color: "var(--muted)", fontSize: "0.62em" }}>
            /{max}
          </span>
        </span>
        {caption && (
          <span
            className="mt-0.5 font-semibold uppercase tracking-wide"
            style={{ color: "var(--muted)", fontSize: "0.36em" }}
          >
            {caption}
          </span>
        )}
      </span>
    </span>
  );
}

export function SeatBar({
  count,
  max,
  className,
}: {
  count: number;
  max: number;
  className?: string;
}) {
  const safeMax = Math.max(1, max);
  const percent = Math.max(0, Math.min(100, Math.round((count / safeMax) * 100)));
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full", className)}
      style={{ background: "var(--surface-2)" }}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(count, max)}
      aria-label={`Заполнено ${Math.min(count, max)} из ${max} мест`}
    >
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{ width: `${percent}%`, background: "var(--accent)" }}
      />
    </div>
  );
}
