"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { deleteAccountAction } from "@/app/actions/profile";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  const errors = state?.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-3">
      {state && !state.ok && state.message && (
        <p className="field-error" role="alert">
          {state.message}
        </p>
      )}
      <div>
        <label htmlFor="delete-account-password" className="label">
          Пароль для подтверждения
        </label>
        <input
          id="delete-account-password"
          name="password"
          type="password"
          className="input"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "delete-account-password-error" : undefined}
        />
        {errors.password && (
          <p id="delete-account-password-error" className="field-error" role="alert">
            {errors.password}
          </p>
        )}
      </div>
      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="confirm"
            required
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ accentColor: "var(--accent)" }}
            aria-invalid={Boolean(errors.confirm)}
          />
          <span>
            Я понимаю, что аккаунт, мои встречи и события, сообщения, жалобы и отметки будут
            удалены безвозвратно.
          </span>
        </label>
        {errors.confirm && (
          <p className="field-error" role="alert">
            {errors.confirm}
          </p>
        )}
      </div>
      <button type="submit" className="btn btn-danger" disabled={pending}>
        <Trash2 size={16} aria-hidden="true" />
        {pending ? "Удаляем аккаунт…" : "Удалить аккаунт навсегда"}
      </button>
    </form>
  );
}
