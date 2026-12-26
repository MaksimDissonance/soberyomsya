import { expect, test, type Page } from "@playwright/test";
import {
  DEFAULT_PASSWORD,
  completeOnboarding,
  createMeetup,
  extractActivityId,
  joinActivity,
  openActivity,
  registerUser,
  uniqueEmail,
} from "./helpers";

test.describe.configure({ mode: "serial" });

async function ensureAdmin(page: Page): Promise<void> {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill("admin@e2e.test");
  await page.getByLabel("Пароль").fill(DEFAULT_PASSWORD);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  try {
    await page.waitForURL((url) => url.pathname !== "/login", { timeout: 8_000 });
  } catch {
    await registerUser(page, { email: "admin@e2e.test", name: "Админ E2E" });
  }
}

test("возраст 14+, район, статус набора и уведомления", async ({ browser }) => {
  test.setTimeout(180_000);
  const suffix = Date.now().toString(36);
  const title = `Встреча с минимумом ${suffix}`;
  const organizer = await browser.newContext();
  const page = await organizer.newPage();

  // Регистрация невозможна без подтверждения возраста и согласия с документами.
  const email = uniqueEmail("launch");
  await page.goto("/signup", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill(DEFAULT_PASSWORD);
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page).toHaveURL(/\/signup/);
  await page.locator('input[name="ageConfirmed"]').check();
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page).toHaveURL(/\/signup/);
  await page.locator('input[name="termsAccepted"]').check();
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await page.waitForURL((url) => url.pathname === "/welcome", { timeout: 20_000 });
  await completeOnboarding(page, { name: "Мария Запуск" });

  // Документы доступны по ссылкам из подвала.
  await page.goto("/legal/privacy", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "Политика обработки персональных данных" }),
  ).toBeVisible();
  await page.goto("/legal/rules", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Правила встреч и безопасности" })).toBeVisible();
  await page.goto("/legal/terms", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Пользовательское соглашение" })).toBeVisible();

  // Встреча с минимумом 3 и районом: пока набирается.
  const activityId = await createMeetup(page, {
    title,
    description: "Проверяем минимальный порог группы, район в фильтрах и уведомления.",
    maxParticipants: 5,
    minParticipants: 3,
    district: "Тестовый район",
    place: "Кафе «Запуск», ул. Проверочная, 1",
  });
  await expect(page.getByText("Встреча набирается: нужно минимум 3 участников")).toBeVisible();
  await expect(page.getByText(/До минимума не хватает 2/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Поделиться" })).toBeVisible();

  // Быстрый фильтр «Сегодня» и фильтр по району.
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Сегодня", exact: true }).click();
  await expect(page).toHaveURL(/when=today/);
  await page.getByRole("link", { name: "Сбросить всё" }).click();
  await expect(page).not.toHaveURL(/when=/);
  await page.getByRole("button", { name: /^Район или метро/ }).click();
  const districtDialog = page.getByRole("dialog", { name: "Район или метро" });
  await expect(districtDialog).toBeVisible();
  await districtDialog.getByLabel("Найти район или метро").fill("Тестовый");
  await districtDialog.getByRole("option", { name: "Тестовый район", exact: true }).click();
  await expect(page).toHaveURL(/district=/);
  await expect(districtDialog).toHaveCount(0);
  await expect(page.getByRole("link", { name: `Подробнее: ${title}` })).toBeVisible();

  // Второй участник присоединяется — организатору приходит уведомление.
  const participant = await browser.newContext();
  const participantPage = await participant.newPage();
  await registerUser(participantPage, { name: "Пётр Запуск" });
  await openActivity(participantPage, activityId);
  await joinActivity(participantPage);
  await expect(participantPage.getByText(/До минимума не хватает 1/)).toBeVisible();

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: /Уведомления, непрочитанных: 1/ })).toBeVisible();
  await page.getByRole("link", { name: /Уведомления/ }).click();
  await page.waitForURL(/\/notifications/);
  await expect(page.getByText("Новый участник встречи")).toBeVisible();
  await expect(page.getByText("Новое", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Отметить все прочитанными" }).click();
  await page.waitForURL(/read=1/);
  await expect(page.getByText("Все уведомления отмечены как прочитанные.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Уведомления, непрочитанных/ })).toHaveCount(0);

  await Promise.all([organizer.close(), participant.close()]);
});

test("проверка организатора, явка в профиле и удаление аккаунта", async ({ browser }) => {
  test.setTimeout(180_000);
  const suffix = Date.now().toString(36);
  const title = `Встреча для проверки ${suffix}`;
  const organizer = await browser.newContext();
  const page = await organizer.newPage();
  const email = await registerUser(page, { name: "Ольга Проверка" });

  const activityId = await createMeetup(page, {
    title,
    description: "Встреча для проверки бейджа организатора и удаления аккаунта.",
    place: "Библиотека «Проверка», ул. Тестовая, 7",
    district: "Проверочный",
  });
  expect(extractActivityId(page.url())).toBe(activityId);
  await expect(page.getByText("Проверен", { exact: true })).toHaveCount(0);

  // Администратор подтверждает организатора.
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await ensureAdmin(adminPage);
  await adminPage.goto("/admin/users", { waitUntil: "networkidle" });
  const row = adminPage.locator("article", { hasText: email });
  await row.getByRole("button", { name: "Подтвердить организатора" }).click();
  await expect(row.getByText("Проверенный организатор").first()).toBeVisible({ timeout: 15_000 });
  await expect(row.getByRole("button", { name: "Снять проверку" })).toBeVisible();

  // Бейдж появляется на странице встречи и в публичном профиле.
  await openActivity(page, activityId);
  await expect(page.getByText("Проверен", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: /Организатор: Ольга Проверка/ }).click();
  await page.waitForURL(/\/users\//);
  await expect(page.getByText("Проверенный организатор")).toBeVisible();

  // Удаление аккаунта с подтверждением пароля.
  await page.goto("/me", { waitUntil: "networkidle" });
  await page.getByLabel("Пароль для подтверждения").fill(DEFAULT_PASSWORD);
  await page.getByLabel(/Я понимаю, что аккаунт/).check();
  await page.getByRole("button", { name: "Удалить аккаунт навсегда" }).click();
  await page.waitForURL((url) => url.pathname === "/" && url.searchParams.get("notice") === "account-deleted", {
    timeout: 20_000,
  });
  await expect(page.getByText(/Аккаунт и связанные с ним данные удалены/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Войти" })).toBeVisible();

  const loginAfter = await browser.newContext();
  const loginPage = await loginAfter.newPage();
  await loginPage.goto("/login", { waitUntil: "networkidle" });
  await loginPage.getByLabel("Email").fill(email);
  await loginPage.getByLabel("Пароль").fill(DEFAULT_PASSWORD);
  await loginPage.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(loginPage.getByText("Неверный email или пароль.")).toBeVisible();

  await Promise.all([organizer.close(), adminContext.close(), loginAfter.close()]);
});
