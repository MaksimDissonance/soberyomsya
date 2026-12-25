"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  adminHideActivityAction,
  adminSetReportStatusAction,
  adminSetUserBannedAction,
  setThemeAction,
} from "@/app/actions/admin";
import type { ReportStatus, ThemeId } from "@/lib/constants";
import type { FormState } from "@/lib/forms";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { NoticeBanner } from "@/components/ui/notice-banner";

function ActiveStateMessage({ states }: { states: FormState[] }) {
  const state = states.find((item) => item && !item.ok) ?? states.find((item) => item) ?? null;
  if (!state || !state.message) return null;
  return (
    <NoticeBanner tone={state.ok ? "success" : "error"} className="text-sm">
      {state.message}
    </NoticeBanner>
  );
}

export function ReportAdminActions({
  reportId,
  status,
  targetType,
  targetId,
  targetHidden,
  targetBanned,
}: {
  reportId: string;
  status: ReportStatus;
  targetType: "activity" | "user";
  targetId: string;
  targetHidden: boolean;
  targetBanned: boolean;
}) {
  const [statusState, statusAction, statusPending] = useActionState(
    adminSetReportStatusAction,
    null,
  );
  const [hideState, hideAction, hidePending] = useActionState(adminHideActivityAction, null);
  const [banState, banAction, banPending] = useActionState(adminSetUserBannedAction, null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {status === "new" && (
          <form action={statusAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="reportId" value={reportId} />
            <button
              type="submit"
              name="status"
              value="dismissed"
              className="btn btn-outline btn-sm"
              disabled={statusPending}
            >
              {statusPending ? "Обновляем…" : "Отклонить"}
            </button>
            <button
              type="submit"
              name="status"
              value="reviewed"
              className="btn btn-soft btn-sm"
              disabled={statusPending}
            >
              Отметить рассмотренной
            </button>
          </form>
        )}

        {targetType === "activity" && !targetHidden && (
          <form action={hideAction}>
            <input type="hidden" name="activityId" value={targetId} />
            <ConfirmSubmitButton
              label="Скрыть из афиши"
              confirmLabel="Точно скрыть?"
              cancelLabel="Отмена"
              className="btn btn-danger btn-sm"
              pending={hidePending}
              pendingLabel="Скрываем…"
            />
          </form>
        )}

        {targetType === "user" && !targetBanned && (
          <form action={banAction}>
            <input type="hidden" name="userId" value={targetId} />
            <input type="hidden" name="banned" value="true" />
            <ConfirmSubmitButton
              label="Заблокировать пользователя"
              confirmLabel="Точно заблокировать?"
              cancelLabel="Отмена"
              className="btn btn-danger btn-sm"
              pending={banPending}
              pendingLabel="Блокируем…"
            />
          </form>
        )}
      </div>
      <ActiveStateMessage states={[statusState, hideState, banState]} />
    </div>
  );
}

export function AdminUserBanButton({
  userId,
  banned,
  disabled = false,
  disabledReason,
}: {
  userId: string;
  banned: boolean;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, action, pending] = useActionState(adminSetUserBannedAction, null);

  if (disabled) {
    return (
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled
        title={disabledReason}
      >
        {banned ? "Разблокировать" : "Заблокировать"}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="banned" value={banned ? "false" : "true"} />
        {banned ? (
          <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
            {pending ? "Разблокируем…" : "Разблокировать"}
          </button>
        ) : (
          <ConfirmSubmitButton
            label="Заблокировать"
            confirmLabel="Точно заблокировать?"
            cancelLabel="Отмена"
            className="btn btn-danger btn-sm"
            pending={pending}
            pendingLabel="Блокируем…"
          />
        )}
      </form>
      {state?.message && (
        <p
          className={state.ok ? "text-xs font-semibold" : "field-error"}
          role={state.ok ? "status" : "alert"}
          style={state.ok ? { color: "var(--success-ink)" } : undefined}
        >
          {state.message}
        </p>
      )}
    </div>
  );
}

export function ThemeApplyButton({
  themeId,
  themeName,
  current,
}: {
  themeId: ThemeId;
  themeName: string;
  current: boolean;
}) {
  const [state, action, pending] = useActionState(setThemeAction, null);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) {
      document.documentElement.setAttribute("data-theme", themeId);
      router.replace("/admin/design?saved=1");
      router.refresh();
    }
  }, [state, themeId, router]);

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="theme" value={themeId} />
      <button
        type="submit"
        className={`btn btn-block ${current ? "btn-soft" : "btn-primary"}`}
        disabled={current || pending}
      >
        {current ? "Тема активна" : pending ? "Применяем…" : `Включить «${themeName}»`}
      </button>
      {state && !state.ok && state.message && (
        <p className="field-error" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
