"use client";

import { useActionState } from "react";
import {
  adminDeleteMessageAction,
  adminHideActivityAction,
  adminRevokeUserSessionsAction,
  adminSetChatClosedAction,
  adminSetOrganizerVerifiedAction,
  adminSetReportStatusAction,
  adminSetUserBannedAction,
  adminUnhideActivityAction,
} from "@/app/actions/admin";
import type { ReportStatus } from "@/lib/constants";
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

function SmallStateMessage({ state }: { state: FormState }) {
  if (!state || !state.message) return null;
  return (
    <p
      className={state.ok ? "text-xs font-semibold" : "field-error"}
      role={state.ok ? "status" : "alert"}
      style={state.ok ? { color: "var(--success-ink)" } : undefined}
    >
      {state.message}
    </p>
  );
}

export function AdminActivityHiddenButton({
  activityId,
  hidden,
}: {
  activityId: string;
  hidden: boolean;
}) {
  const [state, action, pending] = useActionState(
    hidden ? adminUnhideActivityAction : adminHideActivityAction,
    null,
  );
  return (
    <div className="space-y-1.5">
      <form action={action}>
        <input type="hidden" name="activityId" value={activityId} />
        {hidden ? (
          <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
            {pending ? "Возвращаем…" : "Вернуть в афишу"}
          </button>
        ) : (
          <ConfirmSubmitButton
            label="Скрыть из афиши"
            confirmLabel="Точно скрыть?"
            cancelLabel="Отмена"
            className="btn btn-danger btn-sm"
            pending={pending}
            pendingLabel="Скрываем…"
          />
        )}
      </form>
      <SmallStateMessage state={state} />
    </div>
  );
}

export function AdminChatToggleButton({
  activityId,
  closed,
}: {
  activityId: string;
  closed: boolean;
}) {
  const [state, action, pending] = useActionState(adminSetChatClosedAction, null);
  return (
    <div className="space-y-1.5">
      <form action={action}>
        <input type="hidden" name="activityId" value={activityId} />
        <input type="hidden" name="closed" value={closed ? "false" : "true"} />
        <button
          type="submit"
          className={closed ? "btn btn-soft btn-sm" : "btn btn-danger btn-sm"}
          disabled={pending}
        >
          {pending ? "Сохраняем…" : closed ? "Открыть чат" : "Закрыть чат"}
        </button>
      </form>
      <SmallStateMessage state={state} />
    </div>
  );
}

export function AdminDeleteMessageButton({ messageId }: { messageId: number }) {
  const [state, action, pending] = useActionState(adminDeleteMessageAction, null);
  return (
    <div className="space-y-1">
      <form action={action}>
        <input type="hidden" name="messageId" value={messageId} />
        <ConfirmSubmitButton
          label="Удалить"
          confirmLabel="Точно удалить?"
          cancelLabel="Отмена"
          className="btn btn-ghost btn-sm"
          pending={pending}
          pendingLabel="Удаляем…"
        />
      </form>
      <SmallStateMessage state={state} />
    </div>
  );
}

export function AdminRevokeSessionsButton({
  userId,
  disabled = false,
  disabledReason,
}: {
  userId: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, action, pending] = useActionState(adminRevokeUserSessionsAction, null);

  if (disabled) {
    return (
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled
        title={disabledReason}
      >
        Завершить сессии
      </button>
    );
  }

  return (
    <div className="space-y-1.5">
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <ConfirmSubmitButton
          label="Завершить сессии"
          confirmLabel="Точно завершить?"
          cancelLabel="Отмена"
          className="btn btn-outline btn-sm"
          pending={pending}
          pendingLabel="Завершаем…"
        />
      </form>
      <SmallStateMessage state={state} />
    </div>
  );
}

export function AdminOrganizerVerifyButton({
  userId,
  verified,
  disabled = false,
  disabledReason,
}: {
  userId: string;
  verified: boolean;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [state, action, pending] = useActionState(adminSetOrganizerVerifiedAction, null);

  if (disabled) {
    return (
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled
        title={disabledReason}
      >
        {verified ? "Снять проверку" : "Подтвердить организатора"}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="verified" value={verified ? "false" : "true"} />
        <button
          type="submit"
          className={verified ? "btn btn-outline btn-sm" : "btn btn-soft btn-sm"}
          disabled={pending}
        >
          {pending
            ? "Сохраняем…"
            : verified
              ? "Снять проверку"
              : "Подтвердить организатора"}
        </button>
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
