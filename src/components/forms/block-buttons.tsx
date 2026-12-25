"use client";

import { useActionState } from "react";
import { ShieldOff, UserRoundCheck } from "lucide-react";
import { blockUserAction, unblockUserAction } from "@/app/actions/blocks";
import type { FormState } from "@/lib/forms";

function InlineError({ state }: { state: FormState }) {
  if (!state || state.ok || !state.message) return null;
  return (
    <p className="field-error" role="alert">
      {state.message}
    </p>
  );
}

export function BlockUserButton({
  targetUserId,
  blocked,
}: {
  targetUserId: string;
  blocked: boolean;
}) {
  const [state, action, pending] = useActionState(blockUserAction, null);

  if (blocked) {
    return (
      <p className="text-sm text-muted">
        Вы заблокировали этого пользователя. Разблокировать можно в разделе «Мои встречи».
      </p>
    );
  }

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="targetUserId" value={targetUserId} />
      <button type="submit" className="btn btn-outline" disabled={pending}>
        <ShieldOff size={16} aria-hidden="true" />
        {pending ? "Блокируем…" : "Заблокировать пользователя"}
      </button>
      <InlineError state={state} />
    </form>
  );
}

export function UnblockUserButton({ targetUserId }: { targetUserId: string }) {
  const [state, action, pending] = useActionState(unblockUserAction, null);
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="targetUserId" value={targetUserId} />
      <button type="submit" className="btn btn-outline btn-sm" disabled={pending}>
        <UserRoundCheck size={15} aria-hidden="true" />
        {pending ? "Разблокируем…" : "Разблокировать"}
      </button>
      <InlineError state={state} />
    </form>
  );
}
