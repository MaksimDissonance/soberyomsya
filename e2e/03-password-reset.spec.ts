import { expect, test } from "@playwright/test";
import { newUser } from "./helpers";

test.describe.configure({ mode: "serial" });

test("восстановление пароля по локальной ссылке завершает старые сессии и защищает от open redirect", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const user = await newUser(browser, {
    name: "Регина Сброс",
    bio: "Проверяю восстановление доступа.",
    password: "oldpassword1",
  });

  const resetContext = await browser.newContext();
  const page = await resetContext.newPage();

  // Неизвестный email: нейтральное сообщение без ссылки.
  await page.goto("/forgot-password", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(`unknown.${Date.now()}@e2e.test`);
  await page.getByRole("button", { name: "Отправить ссылку" }).click();
  await expect(page.getByText(/Если аккаунт с таким email существует/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Открыть ссылку для сброса пароля/ })).toHaveCount(0);

  // Существующий email: в локальном режиме появляется ссылка.
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Отправить ссылку" }).click();
  const link = page.getByRole("link", { name: /Открыть ссылку для сброса пароля/ });
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  expect(href).toContain("/reset-password?token=");
  await link.click();
  await page.waitForURL(/\/reset-password\?token=/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Новый пароль" })).toBeVisible();

  // Несовпадение паролей.
  await page.getByLabel("Новый пароль").fill("newpassword1");
  await page.getByLabel("Повторите пароль").fill("newpassword2");
  await page.getByRole("button", { name: "Сохранить новый пароль" }).click();
  await expect(page.getByText("Пароли не совпадают")).toBeVisible();

  // После ошибки поля пароля очищаются — вводим оба заново.
  await page.getByLabel("Новый пароль").fill("newpassword1");
  await page.getByLabel("Повторите пароль").fill("newpassword1");
  await page.getByRole("button", { name: "Сохранить новый пароль" }).click();
  await page.waitForURL(/\/login\?reset=1/, { timeout: 20_000 });
  await expect(
    page.getByText("Пароль изменён. Войдите с новым паролем — старые сессии завершены."),
  ).toBeVisible();

  // Старая сессия пользователя завершена.
  await user.page.goto("/me", { waitUntil: "networkidle" });
  await expect(user.page).toHaveURL(/\/login\?next=/);

  // Старый пароль больше не подходит.
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Пароль").fill("oldpassword1");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page.getByText("Неверный email или пароль.")).toBeVisible();

  // Одноразовая ссылка больше не работает.
  await page.goto(href!, { waitUntil: "networkidle" });
  await page.getByLabel("Новый пароль").fill("anotherpass1");
  await page.getByLabel("Повторите пароль").fill("anotherpass1");
  await page.getByRole("button", { name: "Сохранить новый пароль" }).click();
  await expect(page.getByText(/Ссылка недействительна или устарела/).first()).toBeVisible();

  // Новый пароль работает.
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Пароль").fill("newpassword1");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Чем займёмся?" })).toBeVisible();

  // Внешний next не уводит с сайта.
  const nextContext = await browser.newContext();
  const nextPage = await nextContext.newPage();
  await nextPage.goto("/login?next=%2F%2Fevil.example", { waitUntil: "networkidle" });
  await nextPage.getByLabel("Email").fill(user.email);
  await nextPage.getByLabel("Пароль").fill("newpassword1");
  await nextPage.getByRole("button", { name: "Войти", exact: true }).click();
  await nextPage.waitForURL((url) => url.pathname === "/", { timeout: 20_000 });
  const finalUrl = new URL(nextPage.url());
  expect(finalUrl.origin).toBe("http://localhost:3100");
  expect(finalUrl.pathname).toBe("/");

  await Promise.all([user.context.close(), resetContext.close(), nextContext.close()]);
});
