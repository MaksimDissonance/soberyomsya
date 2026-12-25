"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ConfirmSubmitButton({
  label,
  confirmLabel,
  cancelLabel = "Остаться",
  className,
  pending = false,
  pendingLabel,
  disabled = false,
  icon,
}: {
  label: string;
  confirmLabel: string;
  cancelLabel?: string;
  className?: string;
  pending?: boolean;
  pendingLabel?: string;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="submit"
        className={className}
        disabled={disabled || pending}
        onClick={(event) => {
          if (disabled || pending) return;
          event.preventDefault();
          setConfirming(true);
        }}
      >
        {icon}
        {pending ? (pendingLabel ?? "Подождите…") : label}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center justify-center gap-2">
      <button type="submit" className={cn(className)} disabled={pending}>
        {pending ? (pendingLabel ?? "Подождите…") : confirmLabel}
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={pending}
        onClick={() => setConfirming(false)}
      >
        {cancelLabel}
      </button>
    </span>
  );
}
