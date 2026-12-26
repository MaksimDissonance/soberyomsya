import { z } from "zod";
import {
  ACTIVITY_KIND_VALUES,
  CATEGORY_VALUES,
  LIMITS,
  REPORT_REASON_VALUES,
  REPORT_STATUS_VALUES,
  THEME_IDS,
} from "./constants";
import { parseAvatarConfig } from "./avatar";
import { MIN_PARTICIPANTS_DEFAULT } from "./activities/availability";
import { getAppTimezone, isValidDateString, localDateTimeToUtc } from "./time";
import { normalizeCity, normalizeWhitespace } from "./utils";

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const flat = z.flattenError(error).fieldErrors;
  const errors: Record<string, string> = {};
  for (const [key, messages] of Object.entries(flat)) {
    if (Array.isArray(messages) && messages[0]) errors[key] = messages[0];
  }
  if (Object.keys(errors).length === 0) errors.form = "Проверьте заполнение формы.";
  return errors;
}

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Введите email")
  .max(LIMITS.emailMax, "Слишком длинный email")
  .pipe(z.email("Введите корректный email"));

export const passwordSchema = z
  .string()
  .min(LIMITS.passwordMin, "Пароль должен быть не короче 8 символов")
  .max(LIMITS.passwordMax, "Пароль должен быть не длиннее 72 символов");

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Введите пароль"),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .transform(normalizeWhitespace)
    .pipe(
      z
        .string()
        .min(LIMITS.displayNameMin, "Имя — от 2 до 40 символов")
        .max(LIMITS.displayNameMax, "Имя — от 2 до 40 символов"),
    ),
  bio: z
    .string()
    .trim()
    .max(LIMITS.bioMax, "Рассказ о себе — не длиннее 280 символов"),
  avatarConfig: z.string().superRefine((value, ctx) => {
    if (!value) {
      ctx.addIssue({ code: "custom", message: "Выберите аватар" });
      return;
    }
    if (!parseAvatarConfig(value)) {
      ctx.addIssue({ code: "custom", message: "Некорректная конфигурация аватара" });
    }
  }),
});

export type ProfileRawInput = z.infer<typeof profileSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "Ссылка для сброса неполная"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Пароли не совпадают",
      });
    }
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const messageBodySchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(
    z
      .string()
      .min(1, "Сообщение не может быть пустым")
      .max(LIMITS.messageMax, "Сообщение — не длиннее 1000 символов"),
  );

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASON_VALUES, "Выберите причину жалобы"),
  comment: z
    .string()
    .trim()
    .max(LIMITS.reportCommentMax, "Комментарий — не длиннее 500 символов"),
});

export interface ReportRawInput {
  reason: string;
  comment: string;
}
export type ReportInput = z.output<typeof reportSchema>;

export const themeSchema = z.enum(THEME_IDS, "Неизвестная тема");

export const reportStatusSchema = z.enum(REPORT_STATUS_VALUES, "Неизвестный статус жалобы");

export const activityRawSchema = z.object({
  kind: z.enum(ACTIVITY_KIND_VALUES, "Выберите тип: встреча или событие"),
  title: z
    .string()
    .trim()
    .transform(normalizeWhitespace)
    .pipe(
      z
        .string()
        .min(LIMITS.titleMin, "Название — от 5 до 80 символов")
        .max(LIMITS.titleMax, "Название — от 5 до 80 символов"),
    ),
  description: z
    .string()
    .trim()
    .pipe(
      z
        .string()
        .min(LIMITS.descriptionMin, "Описание — от 10 до 2000 символов")
        .max(LIMITS.descriptionMax, "Описание — от 10 до 2000 символов"),
    ),
  category: z.enum(CATEGORY_VALUES, "Выберите категорию"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Укажите время"),
  city: z
    .string()
    .transform(normalizeCity)
    .pipe(
      z
        .string()
        .min(LIMITS.cityMin, "Город — от 2 до 60 символов")
        .max(LIMITS.cityMax, "Город — от 2 до 60 символов"),
    ),
  place: z
    .string()
    .trim()
    .transform(normalizeWhitespace)
    .pipe(
      z
        .string()
        .min(LIMITS.placeMin, "Место — от 3 до 140 символов")
        .max(LIMITS.placeMax, "Место — от 3 до 140 символов"),
    ),
  district: z
    .string()
    .optional()
    .default("")
    .transform((value) => normalizeWhitespace(value))
    .pipe(z.string().max(80, "Район или метро — не длиннее 80 символов")),
  maxParticipants: z.string().optional().default(""),
  minParticipants: z.string().optional().default(""),
  sourceUrl: z.string().optional().default(""),
});

export interface ActivityRawInput {
  kind: string;
  title: string;
  description: string;
  category: string;
  date: string;
  time: string;
  city: string;
  place: string;
  district?: string;
  maxParticipants?: string;
  minParticipants?: string;
  sourceUrl?: string;
}

export interface ActivityInput {
  kind: (typeof ACTIVITY_KIND_VALUES)[number];
  title: string;
  description: string;
  category: (typeof CATEGORY_VALUES)[number];
  startsAt: string;
  city: string;
  district: string;
  place: string;
  sourceUrl: string | null;
  maxParticipants: number | null;
  minParticipants: number | null;
}

export type ActivityParseResult =
  | { ok: true; data: ActivityInput }
  | { ok: false; errors: Record<string, string> };

export function parseActivityInput(
  raw: unknown,
  now: Date = new Date(),
  timeZone: string = getAppTimezone(),
): ActivityParseResult {
  const base = activityRawSchema.safeParse(raw);
  if (!base.success) return { ok: false, errors: zodFieldErrors(base.error) };

  const value = base.data;
  const errors: Record<string, string> = {};

  let startsAt: string | null = null;
  if (!isValidDateString(value.date)) {
    errors.date = "Укажите корректную дату";
  } else {
    const startsAtDate = localDateTimeToUtc(value.date, value.time, timeZone);
    if (!startsAtDate) {
      errors.time = "Проверьте время: такой момент не существует";
    } else if (startsAtDate.getTime() < now.getTime() + LIMITS.advanceMinutes * 60_000) {
      errors.time = "Выберите время минимум на 15 минут позже текущего";
    } else {
      startsAt = startsAtDate.toISOString();
    }
  }

  let maxParticipants: number | null = null;
  let minParticipants: number | null = null;
  let sourceUrl: string | null = null;

  if (value.kind === "meetup") {
    const digits = value.maxParticipants.trim();
    if (!/^\d+$/.test(digits)) {
      errors.maxParticipants = "Укажите число участников от 2 до 50";
    } else {
      const parsed = Number(digits);
      if (parsed < LIMITS.participantsMin || parsed > LIMITS.participantsMax) {
        errors.maxParticipants = "Укажите число участников от 2 до 50";
      } else {
        maxParticipants = parsed;
      }
    }

    const minDigits = value.minParticipants.trim() || String(MIN_PARTICIPANTS_DEFAULT);
    if (!/^\d+$/.test(minDigits)) {
      errors.minParticipants = "Укажите минимум участников от 2 до 50";
    } else {
      const parsedMin = Number(minDigits);
      if (parsedMin < LIMITS.participantsMin || parsedMin > LIMITS.participantsMax) {
        errors.minParticipants = "Укажите минимум участников от 2 до 50";
      } else if (maxParticipants !== null && parsedMin > maxParticipants) {
        errors.minParticipants = "Минимум не может быть больше максимума";
      } else {
        minParticipants = parsedMin;
      }
    }
  } else {
    const urlValue = value.sourceUrl.trim();
    if (!urlValue) {
      errors.sourceUrl = "Добавьте ссылку на событие или билеты";
    } else if (urlValue.length > LIMITS.sourceUrlMax) {
      errors.sourceUrl = "Ссылка слишком длинная";
    } else {
      try {
        const url = new URL(urlValue);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          errors.sourceUrl = "Ссылка должна начинаться с http:// или https://";
        } else {
          sourceUrl = url.toString();
        }
      } catch {
        errors.sourceUrl = "Введите корректную ссылку";
      }
    }
  }

  if (Object.keys(errors).length > 0 || !startsAt) return { ok: false, errors };

  return {
    ok: true,
    data: {
      kind: value.kind,
      title: value.title,
      description: value.description,
      category: value.category,
      startsAt,
      city: value.city,
      district: value.district,
      place: value.place,
      sourceUrl,
      maxParticipants,
      minParticipants,
    },
  };
}

export const adminUserSchema = z.object({
  userId: z.string().trim().min(1),
  banned: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export function parseMessageBody(raw: string): { ok: true; body: string } | { ok: false; message: string } {
  const parsed = messageBodySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Проверьте сообщение" };
  }
  return { ok: true, body: parsed.data };
}

export function parseReportInput(raw: ReportRawInput): ReportParseResult {
  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: zodFieldErrors(parsed.error) };
  return { ok: true, data: parsed.data };
}

export type ReportParseResult =
  | { ok: true; data: ReportInput }
  | { ok: false; errors: Record<string, string> };
