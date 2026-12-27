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
