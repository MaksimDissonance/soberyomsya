"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/app/actions/profile";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { AvatarPicker } from "@/components/forms/avatar-picker";

export function ProfileForm({
  mode,
  initialName,
  initialBio,
  initialAvatarConfig,
  initialAvatarImage = null,
  next,
}: {
  mode: "onboarding" | "edit";
  initialName: string;
  initialBio: string;
  initialAvatarConfig: string;
  initialAvatarImage?: string | null;
  next: string;
}) {
  const [state, action, pending] = useActionState(updateProfileAction, null);
  const errors = state?.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      {state && !state.ok && state.message && (
        <NoticeBanner tone="error">{state.message}</NoticeBanner>
      )}

      <AvatarPicker
        initialConfig={state?.values?.avatarConfig || initialAvatarConfig}
        initialImage={initialAvatarImage}
      />

      <div>
        <label htmlFor="profile-name" className="label">
          Отображаемое имя
        </label>
        <input
          id="profile-name"
          name="displayName"
          type="text"
          className="input"
          placeholder="Как к вам обращаться"
          autoComplete="nickname"
          required
          minLength={2}
          maxLength={40}
          defaultValue={state?.values?.displayName ?? initialName}
          aria-invalid={Boolean(errors.displayName)}
          aria-describedby={errors.displayName ? "profile-name-error" : "profile-name-hint"}
        />
        {errors.displayName ? (
          <p id="profile-name-error" className="field-error" role="alert">
            {errors.displayName}
          </p>
        ) : (
          <p id="profile-name-hint" className="hint">
            Это имя увидят участники встреч, событий и чата.
          </p>
        )}
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="profile-bio" className="label mb-0">
            О себе
          </label>
          <span className="text-xs text-muted">необязательно, до 280 символов</span>
        </div>
        <textarea
          id="profile-bio"
          name="bio"
          className="textarea mt-2"
          maxLength={280}
          placeholder="Пара слов об интересах и о том, зачем вы здесь"
          defaultValue={state?.values?.bio ?? initialBio}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby={errors.bio ? "profile-bio-error" : undefined}
        />
        {errors.bio && (
          <p id="profile-bio-error" className="field-error" role="alert">
            {errors.bio}
          </p>
        )}
      </div>

      <button type="submit" className="btn btn-primary btn-lg w-full sm:w-auto" disabled={pending}>
        {pending
          ? "Сохраняем…"
          : mode === "onboarding"
            ? "Сохранить и продолжить"
            : "Сохранить изменения"}
      </button>
    </form>
  );
}
