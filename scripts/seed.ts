import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";

if (process.env.NODE_ENV === "production") {
  console.error("Seed нельзя запускать в production: он пересоздаёт демонстрационные данные.");
  process.exit(1);
}

for (const envFile of [".env.local", ".env"]) {
  if (existsSync(envFile)) {
    try {
      loadEnvFile(envFile);
    } catch {
      // Некорректный .env не должен ломать seed: используются значения по умолчанию.
    }
  }
}

import { getDb } from "../src/lib/db";
import { signUp } from "../src/lib/auth/service";
import { updateProfile } from "../src/lib/users/service";
import { clearDemoAvatarFiles, installDemoAvatar } from "../src/lib/users/avatar-storage";
import { cancelActivity, createActivity, joinActivity } from "../src/lib/activities/service";
import { sendMessage } from "../src/lib/chat/service";
import {
  DEFAULT_AVATAR_CONFIG,
  serializeAvatarConfig,
  type AvatarConfig,
} from "../src/lib/avatar";
import {
  addDaysToDateString,
  dateStringInTimezone,
  getAppTimezone,
  localDateTimeToUtc,
} from "../src/lib/time";
import type { ActivityRawInput } from "../src/lib/validation";
import {
  BOT_ACCOUNTS,
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  LEGACY_DEMO_EMAILS,
  REMOVED_DEMO_EMAILS,
  getDemoAccount,
} from "../src/lib/demo";

function dateAfter(now: Date, days: number): string {
  return addDaysToDateString(dateStringInTimezone(now, getAppTimezone()), days);
}

function clock(now: Date, days: number, time: string): string {
  const date = dateAfter(now, days);
  const utc = localDateTimeToUtc(date, time, getAppTimezone());
  if (!utc) throw new Error(`Не удалось вычислить дату: ${date} ${time}`);
  return date;
}

async function main(): Promise<void> {
  const db = getDb();
  const now = new Date();
  const emailsToRemove = [
    ...LEGACY_DEMO_EMAILS,
    ...REMOVED_DEMO_EMAILS,
    ...DEMO_ACCOUNTS.map((account) => account.email),
    ...BOT_ACCOUNTS.map((account) => account.email),
  ];

  const removeDemo = db.prepare(
    `DELETE FROM users WHERE email IN (${emailsToRemove.map(() => "?").join(", ")})`,
  );
  removeDemo.run(...emailsToRemove);

  const demoProfiles: Array<{
    key: string;
    bio: string;
    avatar: Partial<AvatarConfig>;
    admin?: boolean;
  }> = [
    {
      key: "admin",
      bio: "Слежу за порядком в афише, разбираю жалобы и помогаю встречам оставаться безопасными.",
      avatar: {
        top: "shortFlat",
        hairColor: "2c1b18",
        glasses: "wayfarers",
        clothing: "blazerAndShirt",
        clothesColor: "262e33",
        skinColor: "edb98a",
      },
      admin: true,
    },
    {
      key: "anna",
      bio: "Люблю настолки, кофе и знакомиться с новыми людьми. Организую уютные игры для новичков.",
      avatar: {
        top: "bob",
        hairColor: "a55728",
        clothing: "collarAndSweater",
        clothesColor: "ffafb9",
        skinColor: "edb98a",
      },
    },
    {
      key: "boris",
      bio: "Бегаю по утрам, играю в настолки и иногда хожу на лекции. За спокойный темп и хорошие разговоры.",
      avatar: {
        top: "shortWaved",
        hairColor: "2c1b18",
        facialHair: "beardMedium",
        clothing: "hoodie",
        clothesColor: "25557c",
        skinColor: "d08b5b",
      },
    },
  ];

  const users: Record<string, string> = {};
  const ids: string[] = [];
  clearDemoAvatarFiles();
  for (const profile of demoProfiles) {
    const account = getDemoAccount(profile.key);
    if (!account) throw new Error(`Не найден демо-аккаунт с ключом ${profile.key}`);
    const created = await signUp(db, { email: account.email, password: DEMO_PASSWORD }, now);
    updateProfile(
      db,
      created.userId,
      {
        displayName: account.personName,
        bio: profile.bio,
        avatarConfig: serializeAvatarConfig({ ...DEFAULT_AVATAR_CONFIG, ...profile.avatar }),
      },
      now,
    );
    if (profile.admin) {
      db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(created.userId);
    }
    const demoAvatarPath = path.resolve("assets", "demo-avatars", `${profile.key}.webp`);
    if (existsSync(demoAvatarPath)) {
      installDemoAvatar(db, created.userId, profile.key, readFileSync(demoAvatarPath));
    }
    users[profile.key] = created.userId;
    ids.push(created.userId);
  }

  const bots: Record<string, string> = {};
  for (const bot of BOT_ACCOUNTS) {
    const created = await signUp(db, { email: bot.email, password: DEMO_PASSWORD }, now);
    updateProfile(
      db,
      created.userId,
      {
        displayName: bot.personName,
        bio: bot.bio,
        avatarConfig: serializeAvatarConfig(DEFAULT_AVATAR_CONFIG),
      },
      now,
    );
    const botAvatarPath = path.resolve("assets", "demo-avatars", `bot-${bot.key}.webp`);
    if (existsSync(botAvatarPath)) {
      installDemoAvatar(db, created.userId, `bot-${bot.key}`, readFileSync(botAvatarPath));
    }
    bots[bot.key] = created.userId;
    ids.push(created.userId);
  }

  const anna = users.anna!;
  const boris = users.boris!;
  const marina = bots.marina!;
  const sofya = bots.sofya!;
  const nika = bots.nika!;
  const dasha = bots.dasha!;
  const kirill = bots.kirill!;
  const artem = bots.artem!;
  const lev = bots.lev!;
  const grisha = bots.grisha!;

  // Анна — проверенный организатор в демо-данных, чтобы показать бейдж и статистику.
  db.prepare("UPDATE users SET verified_organizer_at = ? WHERE id = ?").run(
    now.toISOString(),
    anna,
  );

  function meetup(
    actorId: string,
    overrides: Partial<ActivityRawInput> &
      Pick<ActivityRawInput, "title" | "description" | "place">,
    days: number,
    time: string,
    extra: Partial<ActivityRawInput> = {},
  ): string {
    return createActivity(
      db,
      actorId,
      {
        kind: "meetup",
        category: "other",
        date: clock(now, days, time),
        time,
        city: "Москва",
        maxParticipants: "6",
        sourceUrl: "",
        ...overrides,
        ...extra,
      },
      now,
    );
  }

  function event(
    actorId: string,
    overrides: Partial<ActivityRawInput> &
      Pick<ActivityRawInput, "title" | "description" | "place">,
    days: number,
    time: string,
    extra: Partial<ActivityRawInput> = {},
  ): string {
    return createActivity(
      db,
      actorId,
      {
        kind: "event",
        category: "culture",
        date: clock(now, days, time),
        time,
        city: "Москва",
        maxParticipants: "",
        sourceUrl: "https://example.com/events/demo",
        ...overrides,
        ...extra,
      },
      now,
    );
  }

  // 1. Настолки — заполненная встреча с обсуждением.
  const boardGames = meetup(
    anna,
    {
      title: "Настолки в «Точке»: вечер для новичков",
      description:
        "Играем в лёгкие и весёлые настолки: «Каркассон», «Кодовые имена», «Азул». Опыт не нужен — всё объясним на месте. Заказываем кофе и что-нибудь к столу по желанию.",
      category: "board_games",
      district: "Басманный",
      place: "Кафе «Точка» на Покровке, ул. Покровка, 12",
      maxParticipants: "6",
      minParticipants: "3",
    },
    2,
    "19:00",
  );
  joinActivity(db, boris, boardGames, now);
  joinActivity(db, kirill, boardGames, now);
  joinActivity(db, marina, boardGames, now);
  sendMessage(
    db,
    anna,
    boardGames,
    "Привет! Возьму «Каркассон», «Кодовые имена» и что-нибудь простое для старта. Что взять с собой?",
    now,
  );
  sendMessage(
    db,
    boris,
    boardGames,
    "Отлично! Я принесу «Азул». Буду к 19:00, узнаете по синему худи.",
    new Date(now.getTime() + 60_000),
  );
  sendMessage(
    db,
    kirill,
    boardGames,
    "Я новичок, но очень хочу попробовать :) Можно без опыта?",
    new Date(now.getTime() + 120_000),
  );
  sendMessage(
    db,
    anna,
    boardGames,
    "Конечно! Всё объясним на месте. Просто приходите с хорошим настроением.",
    new Date(now.getTime() + 180_000),
  );

  // 2. Прогулка — организатор-бот Марина; Анна участник, Борис не идёт.
  const walk = meetup(
    marina,
    {
      title: "Утренняя прогулка по ВДНХ с кофе",
      description:
        "Идём неспешно от главной арки до фонтана «Дружба народов», фотографируем павильоны и болтаем. Возьмите термос или кофе с собой и удобную обувь.",
      category: "walks",
      district: "ВДНХ",
      place: "ВДНХ, главный вход у арки",
      maxParticipants: "8",
    },
    3,
    "11:00",
  );
  joinActivity(db, anna, walk, now);
  joinActivity(db, dasha, walk, now);
  sendMessage(
    db,
    marina,
    walk,
    "Если будет дождь — перенесём, но прогноз пока хороший. Я буду с пленочным фотоаппаратом.",
    now,
  );

  // 3. Спорт — организатор Борис; Анна не участвует, идут боты.
  const run = meetup(
    boris,
    {
      title: "Пробежка в Парке Горького для начинающих",
      description:
        "Спокойный темп, 5–6 км с остановками на разминку и воду. Никого не бросаем: бежим по самочувствию группы. После — растяжка и кофе для желающих.",
      category: "sport",
      district: "Якиманка",
      place: "Парк Горького, главный вход со стороны Садового кольца",
      maxParticipants: "6",
    },
    4,
    "09:00",
  );
  joinActivity(db, artem, run, now);
  joinActivity(db, dasha, run, now);
  sendMessage(
    db,
    boris,
    run,
    "Разминка у входа в 9:00. Темп разговорный, так что берите тех, кто давно не бегал.",
    now,
  );

  // 4. Творчество — организатор-бот Софья; пока набирается (2 из 3 минимума).
  const sketches = meetup(
    sofya,
    {
      title: "Скетчи в кафе: рисуем людей и кофе",
      description:
        "Берём скетчбуки и рисуем всё, что видим вокруг: чашки, круассаны, людей за соседними столами. Уровень любой, главное — процесс. Материалы берите свои.",
      category: "creativity",
      district: "Тверской",
      place: "Кофейня «Френч Бейкери» на Тверской, ул. Тверская, 12",
      maxParticipants: "5",
      minParticipants: "3",
    },
    5,
    "18:30",
  );
  joinActivity(db, anna, sketches, now);
  sendMessage(
    db,
    anna,
    sketches,
    "Я рисую почти с нуля, но очень хочу попробовать. Возьму простой карандаш и блокнот.",
    now,
  );
  sendMessage(
    db,
    sofya,
    sketches,
    "Идеально! Начнём с быстрых набросков по 2 минуты, это совсем не страшно.",
    new Date(now.getTime() + 60_000),
  );

  // 5. Полная встреча: разговорный английский — организатор-бот Лев, Борис участник.
  const english = meetup(
    lev,
    {
      title: "Разговорный английский за кофе",
      description:
        "Встречаемся, чтобы полчаса говорить только по-английски на тему «Планы на выходные». Уровень — уверенный A2 и выше. Никаких учебников, только живая практика.",
      category: "learning",
      district: "Замоскворечье",
      place: "Кафе «Дом культуры» на Пятницкой, ул. Пятницкая, 25",
      maxParticipants: "2",
    },
    6,
    "19:00",
  );
  joinActivity(db, boris, english, now);
  sendMessage(db, lev, english, "Speaking only! Тема встречи — планы на выходные.", now);

  // 6. Встреча в музее — организатор Анна; Борис не идёт.
  const gallery = meetup(
    anna,
    {
      title: "Идём в Третьяковку небольшой компанией",
      description:
        "Берём билеты заранее и идём по основной экспозиции в Лаврушинском переулке. Я не искусствовед, просто люблю рассматривать картины и обсуждать их. После — кофе.",
      category: "culture",
      district: "Замоскворечье",
      place: "Государственная Третьяковская галерея, Лаврушинский пер., 10",
      maxParticipants: "5",
    },
    9,
    "12:00",
  );
  joinActivity(db, nika, gallery, now);
  joinActivity(db, grisha, gallery, now);

  // 7. Событие: выставка — организатор-бот Ника; Анна и Борис не идут.
  const avantGarde = event(
    nika,
    {
      title: "Выставка «Русский авангард»: идём вместе",
      description:
        "Идём на большую выставку русского авангарда в Новую Третьяковку. Билеты покупаем самостоятельно на сайте музея, встречаемся у входа за 10 минут до открытия.",
      category: "culture",
      district: "Якиманка",
      place: "Новая Третьяковка, ул. Крымский Вал, 10",
      sourceUrl: "https://example.com/events/russian-avangard",
    },
    6,
    "18:00",
  );
  joinActivity(db, grisha, avantGarde, now);
  joinActivity(db, dasha, avantGarde, now);
  joinActivity(db, marina, avantGarde, now);
  sendMessage(
    db,
    nika,
    avantGarde,
    "Берём билеты заранее на сайте. После выставки можно обсудить увиденное за кофе.",
    now,
  );
  sendMessage(db, grisha, avantGarde, "Я с вами! Куплю билет сегодня.", new Date(now.getTime() + 60_000));

  // 8. Событие: лекция — организатор-бот Гриша; Анна и Борис не идут.
  const lecture = event(
    grisha,
    {
      title: "Лекция «Как читать современное искусство»",
      description:
        "Лекция для всех, кто хочет понимать современное искусство, а не проходить мимо. После лекции обсудим услышанное и обменяемся впечатлениями.",
      category: "learning",
      district: "Якиманка",
      place: "Центр современной культуры «Гараж», ул. Крымский Вал, 9",
      sourceUrl: "https://example.com/events/lecture-contemporary-art",
    },
    7,
    "19:30",
  );
  joinActivity(db, nika, lecture, now);
  joinActivity(db, lev, lecture, now);
  sendMessage(db, grisha, lecture, "После лекции останемся на кофе — обсудим, что зацепило.", now);

  // 9. Событие в другом городе — организатор-бот Софья.
  const ceramics = event(
    sofya,
    {
      title: "Маркет локальной керамики «Руки»",
      description:
        "Едем смотреть маркет локальных керамистов: посуда, вазы и небольшие скульптуры. Можно что-то купить себе или в подарок, а потом обсудить увиденное.",
      category: "creativity",
      city: "Санкт-Петербург",
      district: "Василеостровский",
      place: "Пространство «Севкабель Порт», Кожевенная линия, 40",
      sourceUrl: "https://example.com/events/ceramics-market",
    },
    9,
    "13:00",
  );
  joinActivity(db, marina, ceramics, now);

  // 10. Отменённая встреча для архива — организатор Анна, Борис шёл до отмены.
  const cancelled = meetup(
    anna,
    {
      title: "Киновечер под открытым небом",
      description:
        "Хотели устроить просмотр любимого фильма в летнем кинотеатре Музеона, но площадка закрылась на ремонт. Надеемся повторить, когда всё заработает.",
      category: "culture",
      district: "Якиманка",
      place: "Парк «Музеон», летний кинотеатр",
      maxParticipants: "8",
    },
    10,
    "21:00",
  );
  joinActivity(db, boris, cancelled, now);
  cancelActivity(db, anna, cancelled, now);

  db.prepare(`DELETE FROM sessions WHERE user_id IN (${ids.map(() => "?").join(", ")})`).run(...ids);
  db.prepare(
    `DELETE FROM password_reset_tokens WHERE user_id IN (${ids.map(() => "?").join(", ")})`,
  ).run(...ids);

  console.log("Демо-данные «Соберёмся» готовы.");
  console.log("Демо-аккаунты (пароль у всех один):");
  for (const account of DEMO_ACCOUNTS) {
    console.log(`  ${account.label}: ${account.email} / ${DEMO_PASSWORD}`);
  }
  console.log("Боты для наполнения афиши и чатов (пароль тот же):");
  for (const bot of BOT_ACCOUNTS) {
    console.log(`  ${bot.personName}: ${bot.email}`);
  }
  console.log(
    "Создано: 3 демо-аккаунта (1 администратор и 2 пользователя), 8 ботов, 10 встреч и событий (включая отменённую).",
  );
  console.log("База данных: " + (process.env.DATABASE_PATH || "./data/app.db"));
  console.log("Запуск: run.bat → http://127.0.0.1:3000 (или следующий свободный порт)");
  console.log("В dev-режиме на странице входа также есть кнопки быстрого демо-входа.");
}

main().catch((error) => {
  console.error("Не удалось подготовить демо-данные:", error);
  process.exit(1);
});
