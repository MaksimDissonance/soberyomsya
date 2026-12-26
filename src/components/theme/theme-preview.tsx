import { Sparkles } from "lucide-react";
import type { ThemeId } from "@/lib/constants";
import type { ActivityCardData, PublicUser } from "@/lib/types";
import { DEFAULT_AVATAR_CONFIG, serializeAvatarConfig, type AvatarConfig } from "@/lib/avatar";
import { ActivityCard } from "@/components/activity/activity-card";
import { Avatar } from "@/components/ui/avatar";
import { ProgressRing, SeatBar } from "@/components/ui/progress-ring";

function demoAvatar(overrides: Partial<AvatarConfig>): string {
  return serializeAvatarConfig({ ...DEFAULT_AVATAR_CONFIG, ...overrides });
}

const ANNA: PublicUser = {
  id: "demo-anna",
  displayName: "Аня",
  avatarConfig: demoAvatar({ top: "bob", hairColor: "a55728", clothesColor: "5199e4" }),
};
const BORIS: PublicUser = {
  id: "demo-boris",
  displayName: "Борис",
  avatarConfig: demoAvatar({ top: "shortFlat", hairColor: "2c1b18", facialHair: "beardMedium", skinColor: "d08b5b" }),
};
const CAROL: PublicUser = {
  id: "demo-carol",
  displayName: "Каролина",
  avatarConfig: demoAvatar({ top: "longButNotTooLong", hairColor: "d6b370", glasses: "round", skinColor: "ffdbb4", clothing: "collarAndSweater" }),
};

const DEMO_CARD: ActivityCardData = {
  id: "demo-meeting",
  kind: "meetup",
  title: "Настолки в субботу для новичков",
  category: "board_games",
  startsAt: "2027-06-12T16:00:00.000Z",
  city: "Москва",
  district: "Басманный",
  place: "Кафе «Точка» на Покровке",
  participantsCount: 3,
  maxParticipants: 6,
  minParticipants: 2,
  availability: "confirmed",
  organizer: ANNA,
  participantsPreview: [ANNA, BORIS, CAROL],
  status: "upcoming",
};

export function ThemePreview({ themeId }: { themeId: ThemeId }) {
  return (
    <section data-theme={themeId} className="theme-frame">
      <div className="flex items-center justify-between gap-3">
        <span className="text-lg font-extrabold tracking-[-0.04em]" style={{ color: "var(--ink)" }}>
          Соберёмся<span style={{ color: "var(--accent)" }}>.</span>
        </span>
        <span className="chip">Мини-превью</span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1.04fr_0.96fr] sm:items-center">
        <div>
          <span className="chip chip-accent">
            <Sparkles size={13} aria-hidden="true" />
            Живые планы
          </span>
          <h3 className="mt-3 text-[2rem] leading-[1.02] font-extrabold">
            Чем <span style={{ color: "var(--accent)" }}>займёмся?</span>
          </h3>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
            Найдите компанию для прогулки, настолок или спорта — или соберите свою встречу за пару
            минут.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="btn btn-primary btn-sm">Присоединиться</span>
            <span className="btn btn-outline btn-sm">Смотреть афишу</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="chip chip-accent">Настольные игры</span>
            <span className="chip">Прогулки</span>
            <span className="chip">Спорт</span>
          </div>
        </div>

        <ActivityCard activity={DEMO_CARD} interactive={false} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div
          className="rounded-[var(--radius-control)] border p-3.5"
          style={{ borderColor: "var(--border)", background: "var(--surface)" }}
        >
          <p className="text-xs font-bold" style={{ color: "var(--muted)" }}>
            Обсуждение встречи
          </p>
          <div className="mt-3 flex items-start gap-2">
            <Avatar
              name={BORIS.displayName}
              avatarConfig={BORIS.avatarConfig}
              seed={BORIS.id}
              size={26}
            />
            <div className="chat-bubble-other rounded-[16px] px-3 py-2 text-xs leading-relaxed">
              Возьму «Каркассон» и ещё пару настолок для новичков.
            </div>
          </div>
          <div className="mt-2.5 flex justify-end">
            <div className="chat-bubble-own rounded-[16px] px-3 py-2 text-xs leading-relaxed">
              Отлично, до встречи в субботу!
            </div>
          </div>
        </div>

        <div
          className="flex items-center gap-4 rounded-[var(--radius-control)] border p-3.5"
          style={{ borderColor: "var(--border)", background: "var(--surface)" }}
        >
          <ProgressRing value={4} max={6} size={78} stroke={7} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold" style={{ color: "var(--ink)" }}>
              4 из 6 идут
            </p>
            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
              Свободно ещё 2 места — присоединяйтесь.
            </p>
            <div className="mt-2.5">
              <SeatBar count={4} max={6} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
