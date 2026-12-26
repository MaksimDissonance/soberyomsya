import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { formatInTimeZone } from "date-fns-tz";

export const DEFAULT_PASSWORD = "password123";
export const TIMEZONE = "Europe/Moscow";

let userCounter = 0;

export function uniqueEmail(prefix: string): string {
  userCounter += 1;
  const safePrefix = prefix.replace(/[^a-zA-Z0-9]+/g, ".").replace(/^\.+|\.+$/g, "") || "user";
  return `${safePrefix}.${Date.now()}.${userCounter}@e2e.test`;
}

export function futureDate(daysAhead = 3, time = "19:00"): { date: string; time: string } {
  const date = formatInTimeZone(
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000),
    TIMEZONE,
    "yyyy-MM-dd",
  );
  return { date, time };
}

export async function signUp(
  page: Page,
  options: { email: string; password?: string; next?: string },
): Promise<void> {
  const query = options.next ? `?next=${encodeURIComponent(options.next)}` : "";
  await page.goto(`/signup${query}`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(options.email);
  await page.getByLabel("Пароль").fill(options.password ?? DEFAULT_PASSWORD);
  await page.locator('input[name="ageConfirmed"]').check();
  await page.locator('input[name="termsAccepted"]').check();
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await page.waitForURL((url) => url.pathname === "/welcome", { timeout: 20_000 });
}

export async function completeOnboarding(
  page: Page,
  options: { name: string; bio?: string },
): Promise<void> {
  await expect(page.getByRole("heading", { name: "Как вас показать другим?" })).toBeVisible();
  await page.getByLabel("Отображаемое имя").fill(options.name);
  if (options.bio) await page.getByLabel("О себе", { exact: true }).fill(options.bio);
  await page.getByRole("button", { name: "Сохранить и продолжить" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/welcome"), { timeout: 20_000 });
}

export async function registerUser(
  page: Page,
  options: {
    email?: string;
    name: string;
    bio?: string;
    password?: string;
    next?: string;
  },
): Promise<string> {
  const email = options.email ?? uniqueEmail(options.name);
  await signUp(page, { email, password: options.password, next: options.next });
  await completeOnboarding(page, { name: options.name, bio: options.bio });
  return email;
}

export async function newUser(
  browser: Browser,
  options: {
    email?: string;
    name: string;
    bio?: string;
    password?: string;
    next?: string;
  },
): Promise<{ context: BrowserContext; page: Page; email: string }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = await registerUser(page, options);
  return { context, page, email };
}

export async function login(page: Page, email: string, password = DEFAULT_PASSWORD): Promise<void> {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login", { timeout: 20_000 });
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Выйти" }).click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 20_000 });
}

export async function createMeetup(
  page: Page,
  data: {
    title: string;
    description: string;
    category?: string;
    daysAhead?: number;
    time?: string;
    city?: string;
    district?: string;
    place: string;
    maxParticipants?: number;
    minParticipants?: number;
  },
): Promise<string> {
  const { date, time } = futureDate(data.daysAhead ?? 3, data.time ?? "19:00");
  await page.goto("/activities/new", { waitUntil: "networkidle" });
  await page.getByLabel("Название").fill(data.title);
  await page.getByLabel("Описание").fill(data.description);
  await page.getByLabel("Категория").selectOption(data.category ?? "board_games");
  await page.getByLabel("Дата").fill(date);
  await page.getByLabel("Время").fill(time);
  await page.getByLabel("Город").fill(data.city ?? "Москва");
  if (data.district) await page.getByLabel("Район или метро").fill(data.district);
  await page.getByLabel("Место").fill(data.place);
  await page.getByLabel("Сколько человек нужно").fill(String(data.maxParticipants ?? 4));
  if (data.minParticipants !== undefined) {
    await page.getByLabel("Минимум участников").fill(String(data.minParticipants));
  }
  await page.getByRole("button", { name: "Создать встречу", exact: true }).click();
  await page.waitForURL(/\/activities\/[0-9a-f-]+\?notice=created/, { timeout: 20_000 });
  return extractActivityId(page.url());
}

export async function createEvent(
  page: Page,
  data: {
    title: string;
    description: string;
    category?: string;
    daysAhead?: number;
    time?: string;
    city?: string;
    place: string;
    sourceUrl: string;
  },
): Promise<string> {
  const { date, time } = futureDate(data.daysAhead ?? 4, data.time ?? "18:00");
  await page.goto("/activities/new", { waitUntil: "networkidle" });
  await page.getByRole("radio").nth(1).check();
  await page.getByLabel("Название").fill(data.title);
  await page.getByLabel("Описание").fill(data.description);
  await page.getByLabel("Категория").selectOption(data.category ?? "culture");
  await page.getByLabel("Дата").fill(date);
  await page.getByLabel("Время").fill(time);
  await page.getByLabel("Город").fill(data.city ?? "Москва");
  await page.getByLabel("Место").fill(data.place);
  await page.getByLabel("Ссылка на событие или билеты").fill(data.sourceUrl);
  await page.getByRole("button", { name: "Добавить событие", exact: true }).click();
  await page.waitForURL(/\/activities\/[0-9a-f-]+\?notice=created/, { timeout: 20_000 });
  return extractActivityId(page.url());
}

export function extractActivityId(url: string): string {
  const match = url.match(/\/activities\/([0-9a-f-]+)/);
  if (!match?.[1]) throw new Error(`Не удалось извлечь id активности из URL: ${url}`);
  return match[1];
}

export async function joinActivity(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^(Присоединиться|Пойду)$/ }).click();
  await page.waitForURL(/notice=joined/, { timeout: 20_000 });
}

export async function leaveActivity(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Покинуть (встречу|событие)$/ }).click();
  await page.getByRole("button", { name: "Да, выйти" }).click();
  await page.waitForURL(/notice=left/, { timeout: 20_000 });
}

export async function sendChatMessage(page: Page, text: string): Promise<void> {
  await page.getByLabel("Сообщение", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Отправить сообщение" }).click();
  await expect(page.getByText(text, { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue("");
}

export async function openActivity(page: Page, activityId: string): Promise<void> {
  await page.goto(`/activities/${activityId}`, { waitUntil: "networkidle" });
}
