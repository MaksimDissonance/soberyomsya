import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarCheck2, LockKeyhole, Ticket, Users } from "lucide-react";
import type { ActivityDetails, CurrentUser } from "@/lib/types";
import { ACTIVITY_KIND_META } from "@/lib/constants";
import { availabilityBadgeTone, getAvailabilityLabel } from "@/lib/activities/availability";
import { goingLabel, pluralRu, seatsLeftLabel } from "@/lib/utils";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  JoinActivityButton,
  LeaveActivityButton,
  OrganizerControls,
} from "@/components/forms/activity-actions";

function loginHref(details: ActivityDetails): string {
  return `/login?next=${encodeURIComponent(`/activities/${details.id}`)}`;
}

function signupHref(details: ActivityDetails): string {
  return `/signup?next=${encodeURIComponent(`/activities/${details.id}`)}`;
}

function welcomeHref(details: ActivityDetails): string {
  return `/welcome?next=${encodeURIComponent(`/activities/${details.id}`)}`;
}

function joinVerb(details: ActivityDetails): string {
  return details.kind === "event" ? "пойти" : "присоединиться";
}

function StartedNote({ details }: { details: ActivityDetails }) {
  return (
    <div className="flex items-start gap-2 text-sm leading-relaxed text-muted">
      <CalendarCheck2 size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
      <p>{ACTIVITY_KIND_META[details.kind].startedNote}</p>
    </div>
  );
}

export function ActivityActionCard({
  details,
  user,
}: {
  details: ActivityDetails;
  user: CurrentUser | null;
}) {
  const meta = ACTIVITY_KIND_META[details.kind];
  const max = details.maxParticipants;
  const otherParticipants = details.participants.filter((participant) => !participant.isOrganizer);
  const isComplete = Boolean(user && user.displayName.trim());
  const seatsLeft = max !== null ? Math.max(0, max - details.participantsCount) : null;
  const availabilityLabel = getAvailabilityLabel(details.kind, details.availability);
  const recruitingLeft =
    details.availability === "recruiting" && details.minParticipants !== null
      ? Math.max(0, details.minParticipants - details.participantsCount)
      : 0;

  let actions: ReactNode;
  if (details.isCancelled) {
    actions = (
      <div className="flex items-start gap-2 text-sm leading-relaxed text-muted">
        <LockKeyhole size={17} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
        <p>{meta.cancelledNote}</p>
      </div>
    );
  } else if (!user) {
    actions = (
      <>
        <Link href={loginHref(details)} className="btn btn-primary btn-lg btn-block">
          Войти, чтобы {joinVerb(details)}
        </Link>
        <Link href={signupHref(details)} className="btn btn-ghost btn-block">
          Создать аккаунт
        </Link>
        <p className="hint text-center">
          Афиша открыта для всех. Вход нужен только для участия и общения.
        </p>
      </>
    );
  } else if (!isComplete) {
    actions = (
      <>
        <Link href={welcomeHref(details)} className="btn btn-primary btn-lg btn-block">
          Завершить профиль, чтобы участвовать
        </Link>
        <p className="hint text-center">Осталось выбрать имя и аватар.</p>
      </>
    );
  } else if (details.viewer.isOrganizer) {
    if (details.viewer.canCancel) {
      actions = (
        <OrganizerControls
          activityId={details.id}
          kind={details.kind}
          otherParticipants={otherParticipants}
        />
      );
    } else if (details.isHidden || details.organizerBanned) {
      actions = (
        <p className="text-sm leading-relaxed text-muted">
          {details.viewer.joinDisabledReason ?? "Активность недоступна для управления."}
        </p>
      );
    } else {
      actions = <StartedNote details={details} />;
    }
  } else if (details.viewer.isParticipant) {
    if (details.viewer.canLeave) {
      actions = (
        <>
          <span className="badge badge-success">
            <CalendarCheck2 size={13} aria-hidden="true" />
            {meta.joinedLabel}
          </span>
          <LeaveActivityButton activityId={details.id} kind={details.kind} />
        </>
      );
    } else if (details.isHidden || details.organizerBanned) {
      actions = (
        <p className="text-sm leading-relaxed text-muted">
          {details.viewer.joinDisabledReason ?? "Активность недоступна."}
        </p>
      );
    } else {
      actions = (
        <>
          <span className="badge badge-success">
            <CalendarCheck2 size={13} aria-hidden="true" />
            {meta.joinedLabel}
          </span>
          <StartedNote details={details} />
        </>
      );
    }
  } else {
    const reason = details.viewer.canJoin
      ? null
      : (details.viewer.joinDisabledReason ?? "Присоединиться сейчас нельзя.");
    actions = <JoinActivityButton activityId={details.id} kind={details.kind} disabledReason={reason} />;
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">{meta.label}</p>
            <span className={`badge badge-${availabilityBadgeTone(details.availability)}`}>
              {availabilityLabel}
            </span>
          </div>
          <p className="mt-1 text-xl font-extrabold leading-tight text-ink">
            {max !== null ? `${details.participantsCount} из ${max} идут` : goingLabel(details.participantsCount)}
          </p>
          {max !== null && (
            <p className="mt-1 text-sm text-muted">
              {details.participantsCount >= max
                ? "Свободных мест не осталось"
                : seatsLeftLabel(seatsLeft ?? 0)}
            </p>
          )}
          {recruitingLeft > 0 && (
            <p className="mt-1 text-xs font-semibold" style={{ color: "var(--warning-ink)" }}>
              До минимума не хватает {recruitingLeft} — встреча пока набирается.
            </p>
          )}
        </div>
        {max !== null ? (
          <ProgressRing
            value={details.participantsCount}
            max={max}
            size={84}
            stroke={7}
          />
        ) : (
          <span
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
            style={{ background: "var(--accent-soft)", color: "var(--accent-soft-ink)" }}
            aria-hidden="true"
          >
            <Ticket size={22} />
          </span>
        )}
      </div>

      <div className="my-4 h-px w-full" style={{ background: "var(--border)" }} />

      <div className="space-y-3">{actions}</div>

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted">
        {max !== null ? (
          <Users size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        ) : (
          <Ticket size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        )}
        <span>
          {max !== null
            ? `Организатор входит в число участников. Встреча состоится, если наберётся минимум ${
                details.minParticipants ?? 2
              } ${pluralRu(details.minParticipants ?? 2, "человек", "человека", "человек")}.`
            : "Автор события входит в число идущих. Встречайтесь только в общественных местах."}
        </span>
      </p>
    </div>
  );
}

/**
 * Компактная закреплённая панель для смартфона. Полные элементы управления
 * организатора находятся в секции #manage в основном содержимом страницы.
 */
export function MobileActionBar({
  details,
  user,
}: {
  details: ActivityDetails;
  user: CurrentUser | null;
}) {
  const meta = ACTIVITY_KIND_META[details.kind];
  if (details.isCancelled) return null;

  const isComplete = Boolean(user && user.displayName.trim());
  let content: ReactNode = null;

  if (!user) {
    content = (
      <Link href={loginHref(details)} className="btn btn-primary btn-lg btn-block">
        Войти, чтобы {joinVerb(details)}
      </Link>
    );
  } else if (!isComplete) {
    content = (
      <Link href={welcomeHref(details)} className="btn btn-primary btn-lg btn-block">
        Завершить профиль, чтобы участвовать
      </Link>
    );
  } else if (details.viewer.isOrganizer) {
    if (details.viewer.canCancel) {
      content = (
        <>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">Вы {meta.organizerRole}</p>
            <p className="truncate text-xs text-muted">Передать роль или отменить</p>
          </div>
          <a href="#manage" className="btn btn-dark">
            Управление
          </a>
        </>
      );
    }
  } else if (details.viewer.isParticipant) {
    if (details.viewer.canLeave) {
      content = <LeaveActivityButton activityId={details.id} kind={details.kind} />;
    }
  } else if (!details.isHidden && !details.organizerBanned) {
    const reason = details.viewer.canJoin
      ? null
      : (details.viewer.joinDisabledReason ?? "Присоединиться сейчас нельзя.");
    content = <JoinActivityButton activityId={details.id} kind={details.kind} disabledReason={reason} />;
  }

  if (!content) return null;

  return (
    <div className="sticky-action-bar lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center gap-3">{content}</div>
    </div>
  );
}
