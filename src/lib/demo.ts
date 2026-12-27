/**
 * Демонстрационные аккаунты для локального запуска: один администратор и два пользователя.
 * Пароль у всех один; e-mail используют зарезервированный домен example.com.
 */
export const DEMO_PASSWORD = "demo12345";

export const LEGACY_DEMO_DOMAIN = "@demo.soberyomsya.ru";

export const DEMO_ACCOUNTS = [
  {
    key: "admin",
    email: "admin@example.com",
    label: "Администратор",
    personName: "Админ Соберёмся",
    hint: "Жалобы, пользователи и проверка организаторов",
  },
  {
    key: "anna",
    email: "anna@example.com",
    label: "Аня Орлова",
    personName: "Аня Орлова",
    hint: "Пользователь: настолки, прогулки, выставки",
  },
  {
    key: "boris",
    email: "boris@example.com",
    label: "Борис Ким",
    personName: "Борис Ким",
    hint: "Пользователь: пробежки, лекции, встречи",
  },
] as const;

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];
export type DemoAccountKey = DemoAccount["key"];

export function getDemoAccount(key: string | null | undefined): DemoAccount | null {
  return DEMO_ACCOUNTS.find((account) => account.key === key) ?? null;
}

/** Старые адреса демо-аккаунтов, которые seed удаляет при обновлении. */
export const LEGACY_DEMO_EMAILS: string[] = ["admin", "anna", "boris", "carol", "dmitry"].map(
  (name) => `${name}${LEGACY_DEMO_DOMAIN}`,
);

/** Удалённые из набора демо-аккаунты, которые seed подчищает в существующей базе. */
export const REMOVED_DEMO_EMAILS = ["carol@example.com", "dmitry@example.com"];

/**
 * Боты наполняют афишу, участников и чаты, чтобы демо-данные выглядели живее.
 * В блок быстрого входа они не попадают; пароль у них тот же, что у демо-аккаунтов.
 */
export const BOT_ACCOUNTS = [
  {
    key: "marina",
    email: "bot.marina@example.com",
    personName: "Марина Лебедева",
    bio: "Фотографирую город и люблю долгие прогулки. Покажу любимые маршруты и помогу выбрать ракурс.",
  },
  {
    key: "sofya",
    email: "bot.sofya@example.com",
    personName: "Софья Мельникова",
    bio: "Керамист и скетчер. Веду спокойные творческие встречи для тех, кто давно хотел попробовать.",
  },
  {
    key: "nika",
    email: "bot.nika@example.com",
    personName: "Ника Соколова",
    bio: "Хожу на выставки и лекции, читаю нон-фикшн и собираю компании на культурные выходные.",
  },
  {
    key: "dasha",
    email: "bot.dasha@example.com",
    personName: "Даша Романова",
    bio: "Бегаю по утрам, много хожу пешком и люблю знакомиться с новыми людьми в движении.",
  },
  {
    key: "kirill",
    email: "bot.kirill@example.com",
    personName: "Кирилл Орлов",
    bio: "Играю в настолки и НРИ. Объясняю правила так, что новички включаются с первой партии.",
  },
  {
    key: "artem",
    email: "bot.artem@example.com",
    personName: "Артём Волков",
    bio: "Бегаю и катаюсь на велосипеде. За лёгкий темп, хорошую разминку и кофе после пробежки.",
  },
  {
    key: "lev",
    email: "bot.lev@example.com",
    personName: "Лев Тихонов",
    bio: "Преподаю английский и собираю разговорные встречи без учебников и стеснения.",
  },
  {
    key: "grisha",
    email: "bot.grisha@example.com",
    personName: "Григорий Белов",
    bio: "Люблю современное искусство и архитектуру. Хожу на выставки и лекции, делюсь тем, что зацепило.",
  },
] as const;
