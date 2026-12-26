"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink, MailCheck } from "lucide-react";
import {
  requestPasswordResetAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
} from "@/app/actions/auth";
import type { FormState } from "@/lib/forms";
import { NoticeBanner } from "@/components/ui/notice-banner";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error" role="alert">
      {message}
    </p>
  );
}

function FormError({ state }: { state: FormState }) {
  if (!state || state.ok || !state.message) return null;
  return (
    <NoticeBanner tone="error" className="mb-4">
      {state.message}
    </NoticeBanner>
  );
}

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormError state={state} />
      <div>
        <label htmlFor="signin-email" className="label">
          Email
        </label>
        <input
          id="signin-email"
          name="email"
          type="email"
          className="input"
          placeholder="anna@example.com"
          autoComplete="email"
          required
          defaultValue={state?.values?.email ?? ""}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "signin-email-error" : undefined}
        />
        <FieldError id="signin-email-error" message={errors.email} />
      </div>
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="signin-password" className="label mb-0">
            Пароль
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-accent no-underline hover:underline"
          >
            Забыли пароль?
          </Link>
        </div>
        <input
          id="signin-password"
          name="password"
          type="password"
          className="input mt-2"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "signin-password-error" : undefined}
        />
        <FieldError id="signin-password-error" message={errors.password} />
      </div>
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
        {pending ? "Входим…" : "Войти"}
        {!pending && <ArrowRight size={18} aria-hidden="true" />}
      </button>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signUpAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormError state={state} />
      <div>
        <label htmlFor="signup-email" className="label">
          Email
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          className="input"
          placeholder="anna@example.com"
          autoComplete="email"
          required
          defaultValue={state?.values?.email ?? ""}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "signup-email-error" : "signup-email-hint"}
        />
        {errors.email ? (
          <FieldError id="signup-email-error" message={errors.email} />
        ) : (
          <p id="signup-email-hint" className="hint">
            На него придёт ссылка, если однажды забудете пароль.
          </p>
        )}
      </div>
      <div>
        <label htmlFor="signup-password" className="label">
          Пароль
        </label>
        <input
          id="signup-password"
          name="password"
          type="password"
          className="input"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          placeholder="Минимум 8 символов"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "signup-password-error" : "signup-password-hint"}
        />
        {errors.password ? (
          <FieldError id="signup-password-error" message={errors.password} />
        ) : (
          <p id="signup-password-hint" className="hint">
            От 8 до 72 символов. Не используйте пароль от других сервисов.
          </p>
        )}
      </div>
      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="ageConfirmed"
            required
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ accentColor: "var(--accent)" }}
            aria-invalid={Boolean(errors.ageConfirmed)}
            aria-describedby={errors.ageConfirmed ? "signup-age-error" : undefined}
          />
          <span>Мне уже исполнилось 14 лет</span>
        </label>
        <FieldError id="signup-age-error" message={errors.ageConfirmed} />
      </div>

      <div>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink">
          <input
            type="checkbox"
            name="termsAccepted"
            required
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ accentColor: "var(--accent)" }}
            aria-invalid={Boolean(errors.termsAccepted)}
            aria-describedby={errors.termsAccepted ? "signup-terms-error" : "signup-terms-hint"}
          />
          <span>
            Я принимаю{" "}
            <Link
              href="/legal/terms"
              target="_blank"
              className="font-semibold text-accent underline"
            >
              пользовательское соглашение
            </Link>
            ,{" "}
            <Link
              href="/legal/privacy"
              target="_blank"
              className="font-semibold text-accent underline"
            >
              политику конфиденциальности
            </Link>{" "}
            и обязуюсь соблюдать{" "}
            <Link
              href="/legal/rules"
              target="_blank"
              className="font-semibold text-accent underline"
            >
              правила встреч
            </Link>
            .
          </span>
        </label>
        {errors.termsAccepted ? (
          <FieldError id="signup-terms-error" message={errors.termsAccepted} />
        ) : (
          <p id="signup-terms-hint" className="hint pl-6">
            Для 14–17 лет: расскажите родителям, куда и с кем идёте, и выбирайте только людные
            общественные места.
          </p>
        )}
      </div>

      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
        {pending ? "Создаём аккаунт…" : "Создать аккаунт"}
        {!pending && <ArrowRight size={18} aria-hidden="true" />}
      </button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <div className="space-y-5">
      {state?.ok && state.message && (
        <NoticeBanner tone={state.devResetUrl ? "info" : "success"}>
          <p>{state.message}</p>
          {state.devResetUrl && (
            <a
              href={state.devResetUrl}
              className="mt-2 inline-flex items-center gap-1.5 font-bold underline"
            >
              Открыть ссылку для сброса пароля
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          )}
        </NoticeBanner>
      )}
      {state && !state.ok && state.message && (
        <NoticeBanner tone="error">{state.message}</NoticeBanner>
      )}
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="label">
            Email
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            className="input"
            placeholder="anna@example.com"
            autoComplete="email"
            required
            defaultValue={state?.values?.email ?? ""}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "forgot-email-error" : undefined}
          />
          <FieldError id="forgot-email-error" message={errors.email} />
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
          <MailCheck size={18} aria-hidden="true" />
          {pending ? "Отправляем…" : "Отправить ссылку"}
        </button>
      </form>
      <p className="text-xs leading-relaxed text-muted">
        Ссылка действует 1 час и срабатывает один раз. После смены пароля все старые входы будут
        завершены.
      </p>
    </div>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  const errors = state?.fieldErrors ?? {};
  const tokenValue = state?.values?.token ?? token;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={tokenValue} />
      <FormError state={state} />
      <div>
        <label htmlFor="reset-password" className="label">
          Новый пароль
        </label>
        <input
          id="reset-password"
          name="password"
          type="password"
          className="input"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          placeholder="Минимум 8 символов"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "reset-password-error" : undefined}
        />
        <FieldError id="reset-password-error" message={errors.password} />
      </div>
      <div>
        <label htmlFor="reset-confirm" className="label">
          Повторите пароль
        </label>
        <input
          id="reset-confirm"
          name="confirmPassword"
          type="password"
          className="input"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          aria-invalid={Boolean(errors.confirmPassword)}
          aria-describedby={errors.confirmPassword ? "reset-confirm-error" : undefined}
        />
        <FieldError id="reset-confirm-error" message={errors.confirmPassword} />
      </div>
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={pending}>
        {pending ? "Сохраняем…" : "Сохранить новый пароль"}
      </button>
    </form>
  );
}
