"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  isKnownYmGoal,
  isValidYmCounterId,
  type YmFunction,
} from "@/lib/analytics";

function ensureMetrikaScript(): YmFunction | null {
  if (typeof window === "undefined") return null;
  if (!window.ym) {
    const queue = ((...args: unknown[]) => {
      queue.a?.push(args);
    }) as YmFunction;
    queue.a = [];
    queue.l = Date.now();
    window.ym = queue;

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://mc.yandex.ru/metrika/tag.js";
    document.head.appendChild(script);
  }
  return window.ym ?? null;
}

/**
 * Подключает Яндекс.Метрику, отправляет хиты при переходах внутри SPA
 * и цели по параметрам ym_goal/ym_gid, которые проставляют Server Actions.
 * Без YM_COUNTER_ID компонент не делает ничего и не грузит внешний скрипт.
 */
export function YandexMetrika({ counterId }: { counterId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialized = useRef(false);
  const lastHref = useRef<string | null>(null);
  const id = counterId.trim();
  const valid = isValidYmCounterId(id);
  const searchKey = searchParams.toString();

  useEffect(() => {
    if (!valid || initialized.current) return;
    initialized.current = true;
    window.__soberyomsyaYmId = id;
    const ym = ensureMetrikaScript();
    ym?.(id, "init", {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false,
      trackHash: false,
    });
    lastHref.current = window.location.href;
  }, [id, valid]);

  useEffect(() => {
    if (!valid || !initialized.current) return;

    const ym = ensureMetrikaScript();
    const href = `${window.location.origin}${pathname}${searchKey ? `?${searchKey}` : ""}`;
    const previous = lastHref.current;

    if (previous && previous !== href) {
      lastHref.current = href;
      ym?.(id, "hit", href, { referer: previous });
    } else if (!previous) {
      lastHref.current = href;
    }

    const goal = searchParams.get("ym_goal");
    if (!goal || !isKnownYmGoal(goal)) return;
    const gid = searchParams.get("ym_gid") ?? href;
    const storageKey = `soberyomsya:ym_goal:${goal}:${gid}`;
    try {
      if (window.sessionStorage.getItem(storageKey)) return;
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Если sessionStorage недоступен, просто отправляем цель.
    }
    ym?.(id, "reachGoal", goal);
  }, [id, valid, pathname, searchKey, searchParams]);

  return null;
}
