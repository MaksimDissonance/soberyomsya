export const SITE_NAME = "Соберёмся";
export const SITE_TAGLINE = "Найдите компанию для того, что давно хотели попробовать";
export const SITE_DESCRIPTION =
  "Афиша встреч и событий: найдите компанию для прогулки, настолок, спорта или творчества — или соберите свою встречу за минуту.";
export const DEFAULT_CITY = "Москва";

export const CATEGORY_VALUES = [
  "board_games",
  "walks",
  "sport",
  "culture",
  "creativity",
  "learning",
  "other",
] as const;
export type Category = (typeof CATEGORY_VALUES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  board_games: "Настольные игры",
  walks: "Прогулки",
  sport: "Спорт",
  culture: "Культура",
  creativity: "Творчество",
  learning: "Обучение",
  other: "Другое",
};

export const CATEGORIES: ReadonlyArray<{ value: Category; label: string }> = CATEGORY_VALUES.map(
  (value) => ({ value, label: CATEGORY_LABELS[value] }),
);

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORY_VALUES as readonly string[]).includes(value);
}

export const ACTIVITY_KIND_VALUES = ["meetup", "event"] as const;
export type ActivityKind = (typeof ACTIVITY_KIND_VALUES)[number];

export function isActivityKind(value: unknown): value is ActivityKind {
  return typeof value === "string" && (ACTIVITY_KIND_VALUES as readonly string[]).includes(value);
}

export const ACTIVITY_KIND_META = {
  meetup: {
    label: "Встреча",
    plural: "Встречи",
    createLabel: "Создать встречу",
    createTitle: "Новая встреча",
    joinLabel: "Присоединиться",
    joinedLabel: "Вы идёте",
    leaveLabel: "Покинуть встречу",
    cancelLabel: "Отменить встречу",
    organizerLabel: "Организатор",
    organizerRole: "организатор",
    transferLabel: "Передать роль и выйти",
    startedNote:
      "Встреча уже началась: присоединиться, выйти, передать роль или отменить её нельзя. Обсуждение остаётся доступным участникам.",
    cancelledNote: "Встреча отменена организатором. Обсуждение доступно только для чтения.",
    descriptionPlaceholder: "Во что играем, что взять с собой и как вас узнать",
    titlePlaceholder: "Например, «Настолки в субботу для новичков»",
    placePlaceholder: "Кафе, парк, библиотека — название и адрес",
  },
  event: {
    label: "Событие",
    plural: "События",
    createLabel: "Добавить событие",
    createTitle: "Новое событие",
    joinLabel: "Пойду",
    joinedLabel: "Вы идёте",
    leaveLabel: "Покинуть событие",
    cancelLabel: "Отменить событие",
    organizerLabel: "Автор события",
    organizerRole: "автор события",
    transferLabel: "Передать роль и выйти",
    startedNote:
      "Событие уже началось: присоединиться, выйти, передать роль или отменить его нельзя. Обсуждение остаётся доступным участникам.",
    cancelledNote: "Событие отменено автором. Обсуждение доступно только для чтения.",
    descriptionPlaceholder: "Что это за событие и почему стоит пойти",
    titlePlaceholder: "Например, «Выставка современного искусства»",
    placePlaceholder: "Площадка, адрес",
  },
} as const satisfies Record<
  ActivityKind,
  {
    label: string;
    plural: string;
    createLabel: string;
    createTitle: string;
    joinLabel: string;
    joinedLabel: string;
    leaveLabel: string;
    cancelLabel: string;
    organizerLabel: string;
    organizerRole: string;
    transferLabel: string;
    startedNote: string;
    cancelledNote: string;
    descriptionPlaceholder: string;
    titlePlaceholder: string;
    placePlaceholder: string;
  }
>;

export type ActivityNoticeCode = "created" | "joined" | "left" | "cancelled" | "transferred";

const ACTIVITY_NOTICES: Record<ActivityKind, Record<ActivityNoticeCode, string>> = {
  meetup: {
    created: "Встреча создана. Вы организатор и уже в списке участников.",
    joined: "Вы присоединились к встрече. Теперь вам доступно обсуждение.",
    left: "Вы вышли из встречи. Доступ к обсуждению закрыт.",
    cancelled: "Встреча отменена. Она осталась в архиве участников, обсуждение доступно только для чтения.",
    transferred: "Роль организатора передана, вы вышли из встречи. Доступ к обсуждению закрыт.",
  },
  event: {
    created: "Событие добавлено. Вы автор и уже в списке идущих.",
    joined: "Вы идёте на событие. Теперь вам доступно обсуждение.",
    left: "Вы больше не идёте на событие. Доступ к обсуждению закрыт.",
    cancelled: "Событие отменено. Оно осталось в архиве участников, обсуждение доступно только для чтения.",
    transferred: "Роль автора передана, вы больше не идёте на событие. Доступ к обсуждению закрыт.",
  },
};

export function getActivityNotice(kind: ActivityKind, code: string | undefined): string | null {
  if (!code || !(code in ACTIVITY_NOTICES[kind])) return null;
  return ACTIVITY_NOTICES[kind][code as ActivityNoticeCode];
}

export const HOME_NOTICES: Record<string, string> = {
  blocked: "Пользователь заблокирован. Его встречи, события и профиль больше не показываются вам.",
  unblocked: "Пользователь разблокирован.",
  "logged-out": "Вы вышли из аккаунта.",
  "account-deleted":
    "Аккаунт и связанные с ним данные удалены. Спасибо, что были с нами, — возвращайтесь, если захочется.",
};

export const ME_NOTICES: Record<string, string> = {
  "profile-updated": "Профиль обновлён.",
  unblocked: "Пользователь разблокирован — его встречи, события и профиль снова видны.",
  banned: "Аккаунт заблокирован администратором.",
};

export const REPORT_REASON_VALUES = ["spam", "unsafe", "abuse", "other"] as const;
export type ReportReason = (typeof REPORT_REASON_VALUES)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Спам или реклама",
  unsafe: "Небезопасно или подозрительно",
  abuse: "Оскорбления или угрозы",
  other: "Другое",
};

export const REPORT_REASONS: ReadonlyArray<{ value: ReportReason; label: string }> = REPORT_REASON_VALUES.map(
  (value) => ({ value, label: REPORT_REASON_LABELS[value] }),
);

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === "string" && (REPORT_REASON_VALUES as readonly string[]).includes(value);
}

export const REPORT_STATUS_VALUES = ["new", "reviewed", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUS_VALUES)[number];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  new: "Новая",
  reviewed: "Рассмотрена",
  dismissed: "Отклонена",
};

export const REPORT_TARGET_TYPES = ["activity", "user"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const THEME_IDS = ["clean-blue", "tinder-red", "twinby-soft", "blue-soft", "red-bold"] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME: ThemeId = "clean-blue";

export const THEMES: ReadonlyArray<{
  id: ThemeId;
  name: string;
  tagline: string;
  reference: string;
}> = [
  {
    id: "clean-blue",
    name: "Чистый синий",
    tagline: "Белый, графит и электрик. Базовые карточки 24 px.",
    reference: "Референс — ваш скриншот с Pinterest",
  },
  {
    id: "tinder-red",
    name: "Tinder Red",
    tagline: "Красно-коралловый акцент, жирные заголовки, карточки 22 px.",
    reference: "Референс — ребрендинг Tinder 2026",
  },
  {
    id: "twinby-soft",
    name: "Twinby Soft",
    tagline: "Сиренево-голубой градиент, мягкие формы и радиус 28 px.",
    reference: "Референс — Twinby",
  },
  {
    id: "blue-soft",
    name: "Синий + Soft",
    tagline: "Микс A + C: электрик на мягком голубовато-сиреневом фоне.",
    reference: "Микс «Чистый синий» + Twinby Soft",
  },
  {
    id: "red-bold",
    name: "Red + Soft",
    tagline: "Микс B + C: коралловый акцент, тёплый фон, крупные скругления.",
    reference: "Микс Tinder Red + Twinby Soft",
  },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}

export const THEME_COOKIE = "soberyomsya_theme";

/** Тема оформления хранится в cookie браузера; по умолчанию — первый вариант. */
export function resolveTheme(value: string | null | undefined): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME;
}

export const LIMITS = {
  emailMax: 254,
  passwordMin: 8,
  passwordMax: 72,
  displayNameMin: 2,
  displayNameMax: 40,
  bioMax: 280,
  titleMin: 5,
  titleMax: 80,
  descriptionMin: 10,
  descriptionMax: 2000,
  cityMin: 2,
  cityMax: 60,
  placeMin: 3,
  placeMax: 140,
  sourceUrlMax: 500,
  participantsMin: 2,
  participantsMax: 50,
  defaultMaxParticipants: 6,
  advanceMinutes: 15,
  messageMax: 1000,
  reportCommentMax: 500,
  chatHistory: 100,
  chatPollLimit: 200,
  resetTokenMinutes: 60,
  sessionDays: 30,
} as const;

export const SESSION_COOKIE = "soberyomsya_session";
