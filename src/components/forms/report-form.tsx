"use client";

import { useActionState } from "react";
import { Flag } from "lucide-react";
import { reportActivityAction, reportUserAction } from "@/app/actions/reports";
import { REPORT_REASONS } from "@/lib/constants";
import { NoticeBanner } from "@/components/ui/notice-banner";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error" role="alert">
      {message}
    </p>
  );
}

export function ReportForm({
  targetType,
  targetId,
  next,
}: {
  targetType: "activity" | "user";
  targetId: string;
  next: string;
}) {
  const action = targetType === "activity" ? reportActivityAction : reportUserAction;
  const [state, formAction, pending] = useActionState(action, null);
  const errors = state?.fieldErrors ?? {};
  const errorPrefix = `report-${targetType}-${targetId}`;

  if (state?.ok) {
    return (
      <NoticeBanner tone="success">
        {state.message ?? "Спасибо! Жалоба отправлена на проверку."}
      </NoticeBanner>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      {targetType === "activity" ? (
        <input type="hidden" name="activityId" value={targetId} />
      ) : (
        <input type="hidden" name="targetUserId" value={targetId} />
      )}
      <input type="hidden" name="next" value={next} />
      {state && !state.ok && state.message && (
        <NoticeBanner tone="error">{state.message}</NoticeBanner>
      )}

      <div>
        <label htmlFor={`${errorPrefix}-reason`} className="label">
          Причина
        </label>
        <select
          id={`${errorPrefix}-reason`}
          name="reason"
          className="select"
          required
          defaultValue={state?.values?.reason ?? ""}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby={errors.reason ? `${errorPrefix}-reason-error` : undefined}
        >
          <option value="" disabled>
            Выберите причину
          </option>
          {REPORT_REASONS.map((reason) => (
            <option key={reason.value} value={reason.value}>
              {reason.label}
            </option>
          ))}
        </select>
        <FieldError id={`${errorPrefix}-reason-error`} message={errors.reason} />
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={`${errorPrefix}-comment`} className="label mb-0">
            Комментарий
          </label>
          <span className="text-xs text-muted">необязательно, до 500 символов</span>
        </div>
        <textarea
          id={`${errorPrefix}-comment`}
          name="comment"
          className="textarea mt-2"
          rows={3}
          maxLength={500}
          placeholder="Коротко опишите, что не так"
          defaultValue={state?.values?.comment ?? ""}
          aria-invalid={Boolean(errors.comment)}
          aria-describedby={errors.comment ? `${errorPrefix}-comment-error` : undefined}
        />
        <FieldError id={`${errorPrefix}-comment-error`} message={errors.comment} />
      </div>

      <button type="submit" className="btn btn-dark btn-sm" disabled={pending}>
        <Flag size={15} aria-hidden="true" />
        {pending ? "Отправляем…" : "Отправить жалобу"}
      </button>
    </form>
  );
}
