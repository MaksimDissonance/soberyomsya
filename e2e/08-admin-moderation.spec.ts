import { expect, test } from "@playwright/test";
import {
  createMeetup,
  joinActivity,
  newUser,
  openActivity,
  sendChatMessage,
} from "./helpers";

test.describe.configure({ mode: "serial" });

test("админ читает и модерирует чат, ведёт журнал действий и завершает сессии", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const suffix = Date.now().toString(36);
  const title = `Чат для модерации ${suffix}`;

  const admin = await newUser(browser, {
    email: "moderator@e2e.test",
    name: "Админ Модерации",
    bio: "Проверяю чаты, журнал действий и сессии.",
  });
  const anna = await newUser(browser, { name: "Анна Модерация", bio: "Организую встречу." });
  const boris = await newUser(browser, { name: "Борис Модерация", bio: "Участвую во встрече." });

  const activityId = await createMeetup(anna.page, {
    title,
    description: "Встреча для проверки админской модерации чатов и журнала действий.",
    maxParticipants: 4,
    place: "Кафе «Модерация», ул. Тестовая, 8",
  });

  await openActivity(boris.page, activityId);
  await joinActivity(boris.page);
  await sendChatMessage(boris.page, "Привет от Бориса");

  // Обзор админки: статистика и последние действия.
  await admin.page.goto("/admin", { waitUntil: "networkidle" });
  await expect(admin.page.getByRole("heading", { name: "Обзор платформы" })).toBeVisible();
  await expect(admin.page.getByText("Последние действия")).toBeVisible();
  await expect(admin.page.getByText("Новые жалобы")).toBeVisible();
  await expect(admin.page.getByRole("link", { name: /Журнал действий/ }).first()).toBeVisible();

  // Список чатов: находим встречу и открываем модерацию.
  await admin.page.goto("/admin/chats", { waitUntil: "networkidle" });
  await expect(admin.page.getByRole("heading", { name: "Чаты встреч и событий" })).toBeVisible();
  const chatRow = admin.page.locator("article", { hasText: title });
  await expect(chatRow).toBeVisible();
  await chatRow.getByRole("link", { name: /Открыть чат/ }).click();
  await admin.page.waitForURL(new RegExp(`/admin/chats/${activityId}$`), { timeout: 20_000 });
  await expect(admin.page.getByRole("heading", { level: 2, name: title })).toBeVisible();
  await expect(admin.page.getByText("Привет от Бориса", { exact: true })).toBeVisible();

  // Закрываем чат: участники могут читать, но не писать.
  await admin.page.getByRole("button", { name: "Закрыть чат", exact: true }).click();
  await expect(admin.page.getByRole("button", { name: "Открыть чат", exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(
    admin.page.getByText("Участники могут только читать историю", { exact: false }),
  ).toBeVisible();

  await boris.page.reload({ waitUntil: "networkidle" });
  await expect(
    boris.page.getByText("Обсуждение закрыто администратором: читать сообщения можно, писать — нельзя."),
  ).toBeVisible();
  await expect(boris.page.getByLabel("Сообщение", { exact: true })).toHaveCount(0);
  await expect(boris.page.getByText("Привет от Бориса", { exact: true })).toBeVisible();

  // Открываем чат снова: участник снова может писать.
  await admin.page.getByRole("button", { name: "Открыть чат", exact: true }).click();
  await expect(admin.page.getByRole("button", { name: "Закрыть чат", exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await boris.page.reload({ waitUntil: "networkidle" });
  await expect(boris.page.getByLabel("Сообщение", { exact: true })).toBeVisible();
  await sendChatMessage(boris.page, "Привет после открытия");

  // Админ видит новое сообщение и удаляет первое.
  await admin.page.reload({ waitUntil: "networkidle" });
  await expect(admin.page.getByText("Привет после открытия", { exact: true })).toBeVisible();
  const firstMessage = admin.page.locator("li", { hasText: "Привет от Бориса" });
  await firstMessage.getByRole("button", { name: "Удалить", exact: true }).click();
  await firstMessage.getByRole("button", { name: "Точно удалить?", exact: true }).click();
  await expect(admin.page.locator("li", { hasText: "Привет от Бориса" })).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(admin.page.getByText("Привет после открытия", { exact: true })).toBeVisible();

  // На странице встречи админ видит ссылку на модерацию чата.
  await admin.page.goto(`/activities/${activityId}`, { waitUntil: "networkidle" });
  await expect(admin.page.getByRole("link", { name: "Открыть чат в админке" })).toBeVisible();

  // Журнал действий: записи о закрытии чата и удалении сообщения.
  await admin.page.goto("/admin/audit", { waitUntil: "networkidle" });
  await expect(admin.page.getByRole("heading", { name: "Журнал действий" })).toBeVisible();
  await admin.page.getByRole("tab", { name: /Закрытие чата/ }).click();
  await expect(admin.page).toHaveURL(/action=admin\.chat_close/);
  await expect(admin.page.getByText(title, { exact: false }).first()).toBeVisible();
  await admin.page.getByRole("tab", { name: /Удаление сообщения/ }).click();
  await expect(admin.page).toHaveURL(/action=admin\.message_delete/);
  await expect(admin.page.getByText("Удалено сообщение", { exact: false }).first()).toBeVisible();

  // Завершение сессий пользователя из админки.
  await admin.page.goto("/admin/users", { waitUntil: "networkidle" });
  const borisRow = admin.page.locator("article", { hasText: boris.email });
  await borisRow.getByRole("button", { name: "Завершить сессии", exact: true }).click();
  await borisRow.getByRole("button", { name: "Точно завершить?", exact: true }).click();
  await expect(borisRow.getByText(/Завершено сессий:/)).toBeVisible({ timeout: 15_000 });
  expect(await borisRow.getByText("Активных сессий не было.").count()).toBe(0);

  await boris.page.goto("/me", { waitUntil: "networkidle" });
  await expect(boris.page).toHaveURL(/\/login\?next=/);

  // Список активностей админки с поиском.
  await admin.page.goto("/admin/activities", { waitUntil: "networkidle" });
  await expect(admin.page.getByRole("heading", { name: "Встречи и события" })).toBeVisible();
  await admin.page.getByRole("searchbox").fill(title);
  await admin.page.getByRole("button", { name: "Найти", exact: true }).click();
  await expect(admin.page).toHaveURL(/\/admin\/activities\?q=/);
  await expect(admin.page.locator("article", { hasText: title })).toBeVisible();

  await Promise.all([admin.context.close(), anna.context.close(), boris.context.close()]);
});
