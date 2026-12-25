/**
 * Демонстрационные аккаунты для локального запуска.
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
    hint: "Жалобы, бан и темы",
  },
  {
    key: "anna",
    email: "anna@example.com",
    label: "Аня Орлова",
    personName: "Аня Орлова",
    hint: "Настолки и выставки",
  },
  {
    key: "boris",
    email: "boris@example.com",
    label: "Борис Ким",
    personName: "Борис Ким",
    hint: "Встречи и пробежки",
  },
  {
    key: "carol",
    email: "carol@example.com",
    label: "Каролина Ветрова",
    personName: "Каролина Ветрова",
    hint: "Прогулки и события",
  },
  {
    key: "dmitry",
    email: "dmitry@example.com",
    label: "Дмитрий Соколов",
    personName: "Дмитрий Соколов",
    hint: "Лекции и выставки",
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
