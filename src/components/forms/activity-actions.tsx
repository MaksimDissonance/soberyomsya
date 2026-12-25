"use client";

import { useActionState, useId, useState } from "react";
import { LogOut, ShieldAlert, UserRoundCog } from "lucide-react";
import {
  cancelActivityAction,
  joinActivityAction,
  leaveActivityAction,
  transferOrganizerAction,
} from "@/app/actions/activities";
import { ACTIVITY_KIND_META, type ActivityKind } from "@/lib/constants";
import type { FormState } from "@/lib/forms";
import type { ActivityParticipant } from "@/lib/types";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";

function InlineError({ state }: { state: FormState }) {
  if (!state || state.ok || !state.message) return null;
  return (
    <p className="field-error" role="alert">
      {state.message}
    </p>
  );
}

export function JoinActivityButton({
  activityId,
  kind,
  disabledReason,
}: {
  activityId: string;
  kind: ActivityKind;
  disabledReason: string | null;
}) {
  const [state, action, pending] = useActionState(joinActivityAction, null);
  const meta = ACTIVITY_KIND_META[kind];

  if (disabledReason) {
    return (
      <div className="space-y-2">
        <button type="button" className="btn btn-primary btn-lg btn-block" disabled>
          {meta.joinLabel}
        </button>
        <p className="hint text-center" role="status">
          {disabledReason}
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="activityId" value={activityId} />
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
        {pending
          ? kind === "event"
            ? "Отправляем…"
            : "Присоединяемся…"
          : meta.joinLabel}
      </button>
      <InlineError state={state} />
    </form>
  );
}

export function LeaveActivityButton({
  activityId,
  kind,
}: {
  activityId: string;
  kind: ActivityKind;
}) {
  const [state, action, pending] = useActionState(leaveActivityAction, null);
  const [confirming, setConfirming] = useState(false);
  const meta = ACTIVITY_KIND_META[kind];

  if (!confirming) {
    return (
      <button
        type="button"
        className="btn btn-outline btn-lg btn-block"
        onClick={() => setConfirming(true)}
      >
        <LogOut size={17} aria-hidden="true" />
        {meta.leaveLabel}
      </button>
    );
  }

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="activityId" value={activityId} />
      <p className="text-sm leading-relaxed text-muted">
        {kind === "meetup"
          ? "Точно выйти из встречи? Доступ к обсуждению закроется."
          : "Точно выйти из события? Доступ к обсуждению закроется."}
      </p>
      <button type="submit" className="btn btn-danger btn-lg btn-block" disabled={pending}>
        {pending ? "Выходим…" : "Да, выйти"}
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-block"
        disabled={pending}
        onClick={() => setConfirming(false)}
      >
        Остаться
      </button>
      <InlineError state={state} />
    </form>
  );
}

export function OrganizerControls({
  activityId,
  kind,
  otherParticipants,
}: {
  activityId: string;
  kind: ActivityKind;
  otherParticipants: ActivityParticipant[];
}) {
  const meta = ACTIVITY_KIND_META[kind];
  const [cancelState, cancelAction, cancelPending] = useActionState(cancelActivityAction, null);
  const [transferState, transferAction, transferPending] = useActionState(
    transferOrganizerAction,
    null,
  );
  const [selected, setSelected] = useState("");
  const selectId = useId();

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-bold text-ink">Вы {meta.organizerRole}</p>
        <p className="text-sm leading-relaxed text-muted">
          {kind === "meetup"
            ? "Пока встреча не началась, вы можете отменить её или передать роль другому участнику и выйти."
            : "Пока событие не началось, вы можете отменить его или передать роль автора другому участнику и выйти."}
        </p>
        <form action={cancelAction}>
          <input type="hidden" name="activityId" value={activityId} />
          <ConfirmSubmitButton
            label={meta.cancelLabel}
            confirmLabel={kind === "meetup" ? "Да, отменить встречу" : "Да, отменить событие"}
            cancelLabel="Оставить"
            className="btn btn-danger btn-block"
            pending={cancelPending}
            pendingLabel="Отменяем…"
          />
          <div className="mt-2">
            <InlineError state={cancelState} />
          </div>
        </form>
      </div>

      <div
        className="space-y-3 border-t pt-4"
        style={{ borderColor: "var(--border)" }}
      >
        <p className="flex items-center gap-2 text-sm font-bold text-ink">
          <UserRoundCog size={16} className="text-accent" aria-hidden="true" />
          Хотите выйти? Передайте роль
        </p>
        {otherParticipants.length === 0 ? (
          <p className="text-sm leading-relaxed text-muted">
            Пока в {kind === "meetup" ? "встрече" : "событии"} только вы. Чтобы закрыть её, нажмите
            «{meta.cancelLabel}».
          </p>
        ) : (
          <form action={transferAction} className="space-y-3">
            <input type="hidden" name="activityId" value={activityId} />
            <p className="text-sm leading-relaxed text-muted">
              {kind === "meetup"
                ? "Выберите участника: он станет организатором, а вы выйдете из встречи и потеряете доступ к обсуждению."
                : "Выберите участника: он станет автором, а вы выйдете из события и потеряете доступ к обсуждению."}
            </p>
            <div>
              <label htmlFor={selectId} className="label">
                Новый {kind === "meetup" ? "организатор" : "автор"}
              </label>
              <select
                id={selectId}
                name="newOrganizerId"
                className="select"
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
                required
                aria-invalid={Boolean(transferState?.fieldErrors?.newOrganizerId)}
              >
                <option value="">Выберите участника</option>
                {otherParticipants.map((participant) => (
                  <option key={participant.id} value={participant.id}>
                    {participant.displayName}
                  </option>
                ))}
              </select>
              {transferState?.fieldErrors?.newOrganizerId && (
                <p className="field-error" role="alert">
                  {transferState.fieldErrors.newOrganizerId}
                </p>
              )}
            </div>
            <button
              type="submit"
              className="btn btn-outline btn-block"
              disabled={!selected || transferPending}
            >
              <ShieldAlert size={16} aria-hidden="true" />
              {transferPending ? "Передаём…" : meta.transferLabel}
            </button>
            <InlineError state={transferState} />
          </form>
        )}
      </div>
    </div>
  );
}
