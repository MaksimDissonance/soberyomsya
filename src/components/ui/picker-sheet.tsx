"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";

export interface PickerOption {
  value: string;
  label: string;
  hint?: string;
}

/**
 * Выбор одного значения из списка в нижней шторке: с поиском, крупными
 * тап-зонами, отметкой выбранного и вариантом «Все ...» сверху.
 */
export function PickerSheet({
  open,
  title,
  eyebrow,
  allLabel,
  options,
  value,
  placeholder,
  emptyText = "Ничего не найдено",
  onSelect,
  onClose,
}: {
  open: boolean;
  title: string;
  eyebrow?: string;
  allLabel: string;
  options: PickerOption[];
  value: string;
  placeholder: string;
  emptyText?: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches) {
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const normalized = query.trim().toLocaleLowerCase("ru-RU");
  const filtered = normalized
    ? options.filter((option) =>
        `${option.label} ${option.hint ?? ""}`.toLocaleLowerCase("ru-RU").includes(normalized),
      )
    : options;

  const close = () => {
    setQuery("");
    onClose();
  };

  const pick = (next: string) => {
    onSelect(next);
    close();
  };

  return (
    <Sheet open={open} title={title} eyebrow={eyebrow} onClose={close}>
      <div className="px-5">
        <div className="relative">
          <Search
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            className="picker-search input pl-10 pr-10"
            placeholder={placeholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={placeholder}
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
              aria-label="Очистить поиск"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 px-3 pb-5">
        <div className="picker-list" role="listbox" aria-label={title}>
          <button
            type="button"
            role="option"
            aria-selected={value === ""}
            className="picker-option"
            onClick={() => pick("")}
          >
            <span>{allLabel}</span>
            {value === "" && <Check size={18} className="shrink-0" aria-hidden="true" />}
          </button>

          {filtered.map((option) => {
            const active = value === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={active}
                className="picker-option"
                onClick={() => pick(option.value)}
              >
                <span className="min-w-0">
                  <span className="block truncate">{option.label}</span>
                  {option.hint && (
                    <span className="mt-0.5 block text-xs font-medium font-normal text-muted">
                      {option.hint}
                    </span>
                  )}
                </span>
                {active && <Check size={18} className="shrink-0" aria-hidden="true" />}
              </button>
            );
          })}

          {filtered.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-muted">{emptyText}</p>
          )}
        </div>
      </div>
    </Sheet>
  );
}
