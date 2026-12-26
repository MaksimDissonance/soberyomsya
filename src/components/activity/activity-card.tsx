import Link from "next/link";
import { CalendarDays, MapPin, Ticket, Users } from "lucide-react";
import type { ActivityCardData } from "@/lib/types";
import { ACTIVITY_KIND_META, CATEGORY_LABELS } from "@/lib/constants";
import { cn, goingLabel, pluralRu } from "@/lib/utils";
import { formatCardDate } from "@/lib/time";
import { availabilityBadgeTone, getAvailabilityLabel } from "@/lib/activities/availability";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SeatBar } from "@/components/ui/progress-ring";

export function ActivityCard({
  activity,
  interactive = true,
  className,
}: {
  activity: ActivityCardData;
  interactive?: boolean;
  className?: string;
}) {
  const meta = ACTIVITY_KIND_META[activity.kind];
  const availabilityLabel = getAvailabilityLabel(activity.kind, activity.availability);
  const topBadge = activity.isOrganizer ? (
    <span className="badge badge-accent">Вы {activity.kind === "event" ? "автор" : "организатор"}</span>
  ) : activity.isParticipant ? (
    <span className="badge badge-success">Вы идёте</span>
  ) : null;
  const recruitingLeft =
    activity.availability === "recruiting" && activity.minParticipants !== null
      ? Math.max(0, activity.minParticipants - activity.participantsCount)
      : 0;
  const location = `${activity.city}${activity.district ? `, ${activity.district}` : ""}, ${activity.place}`;

  return (
    <article
      className={cn(
        "card relative flex h-full flex-col p-5",
        interactive && "card-hover",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="chip chip-accent">
          <CategoryIcon category={activity.category} size={14} />
          {CATEGORY_LABELS[activity.category]}
        </span>
        {topBadge}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
        <span className="flex items-center gap-1.5">
          {activity.kind === "event" ? (
            <Ticket size={14} aria-hidden="true" />
          ) : (
            <Users size={14} aria-hidden="true" />
          )}
          <span>{meta.label}</span>
        </span>
        <span className={cn("badge", `badge-${availabilityBadgeTone(activity.availability)}`)}>
          {availabilityLabel}
        </span>
      </div>

      <h3 className="mt-2 text-xl font-extrabold leading-[1.15] text-ink">
        {interactive ? (
          <Link
            href={`/activities/${activity.id}`}
            className="text-ink no-underline after:absolute after:inset-0 after:rounded-[var(--radius-card)] after:content-['']"
            aria-label={`Подробнее: ${activity.title}`}
          >
            {activity.title}
          </Link>
        ) : (
          activity.title
        )}
      </h3>

      <div className="mt-3.5 space-y-2 text-sm">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <CalendarDays size={16} className="shrink-0 text-accent" aria-hidden="true" />
          <span>{formatCardDate(activity.startsAt)}</span>
        </p>
        <p className="flex items-start gap-2 text-muted">
          <MapPin size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <span className="line-clamp-2">{location}</span>
        </p>
      </div>

      <div className="mt-auto space-y-3 pt-5">
        {activity.maxParticipants !== null && (
          <SeatBar count={activity.participantsCount} max={activity.maxParticipants} />
        )}
        {recruitingLeft > 0 && (
          <p className="text-xs font-semibold" style={{ color: "var(--warning-ink)" }}>
            Набирается: до минимума ещё {recruitingLeft}{" "}
            {pluralRu(recruitingLeft, "человек", "человека", "человек")}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <AvatarStack
              users={activity.participantsPreview}
              total={activity.participantsCount}
              size={26}
            />
            <span className="truncate text-sm font-semibold text-ink">
              {activity.maxParticipants !== null
                ? `${activity.participantsCount} из ${activity.maxParticipants}`
                : goingLabel(activity.participantsCount)}
            </span>
          </div>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            <Avatar
              name={activity.organizer.displayName}
              avatarConfig={activity.organizer.avatarConfig}
              avatarImage={activity.organizer.avatarImage}
              seed={activity.organizer.id}
              size={22}
            />
            <span className="max-w-[104px] truncate">{activity.organizer.displayName}</span>
          </span>
        </div>
      </div>
    </article>
  );
}
