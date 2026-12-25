"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { setThemePreferenceAction } from "@/app/actions/theme";
import type { ThemeId } from "@/lib/constants";

export function ThemePickerButton({
  themeId,
  themeName,
  current,
}: {
  themeId: ThemeId;
  themeName: string;
  current: boolean;
}) {
  const [state, action, pending] = useActionState(setThemePreferenceAction, null);
  const router = useRouter();

  useEffect(() => {
    if (!state?.ok) return;
    // Сразу применяем тему к открытой странице и обновляем серверные данные,
    // чтобы выбор сохранился в cookie и пережил перезагрузку.
    document.documentElement.setAttribute("data-theme", themeId);
    router.replace("/settings?saved=1");
    router.refresh();
  }, [state, themeId, router]);

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="theme" value={themeId} />
      <button
        type="submit"
        className={`btn btn-block ${current ? "btn-soft" : "btn-primary"}`}
        disabled={current || pending}
        aria-pressed={current}
      >
        {current ? "Тема активна" : pending ? "Применяем…" : `Выбрать «${themeName}»`}
      </button>
      {state && !state.ok && state.message && (
        <p className="field-error" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
