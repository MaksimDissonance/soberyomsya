import { expect, test } from "@playwright/test";
import {
  createMeetup,
  joinActivity,
  leaveActivity,
  newUser,
  openActivity,
} from "./helpers";

test.describe.configure({ mode: "serial" });

test("лимит мест, передача роли, отмена и доступ к отменённой встрече", async ({ browser }) => {
  test.setTimeout(150_000);
  const suffix = Date.now().toString(36);
  const title = `Встреча на двоих ${suffix}`;

  const anna = await newUser(browser, { name: "Анна Лимит" });
  const boris = await newUser(browser, { name: "Борис Лимит" });
  const kirill = await newUser(browser, { name: "Кирилл Лимит" });

  const activityId = await createMeetup(anna.page, {
    title,
    description: "Небольшая встреча ровно на двух человек: проверяем лимит мест и передачу роли.",
    maxParticipants: 2,
    place: "Кафе «Лимит», ул. Тестовая, 2",
  });

  // Второй участник занимает последнее место.
  await openActivity(boris.page, activityId);
  await joinActivity(boris.page);
  await expect(boris.page.getByText("2 из 2 идут").first()).toBeVisible();

  // Третьему участнику кнопка недоступна и объяснено почему.
  await openActivity(kirill.page, activityId);
  await expect(kirill.page.getByText("2 из 2 идут").first()).toBeVisible();
  await expect(kirill.page.getByRole("button", { name: "Присоединиться", exact: true })).toBeDisabled();
  await expect(kirill.page.getByText("Свободных мест не осталось.").first()).toBeVisible();

  // Организатор передаёт роль Борису и выходит.
  await openActivity(anna.page, activityId);
  await expect(anna.page.getByText("Вы организатор").filter({ visible: true })).toBeVisible();
  await anna.page
    .getByLabel("Новый организатор")
    .filter({ visible: true })
    .selectOption({ label: "Борис Лимит" });
  await anna.page.getByRole("button", { name: "Передать роль и выйти" }).click();
  await anna.page.waitForURL(/notice=transferred/, { timeout: 20_000 });
  await expect(
    anna.page.getByText("Роль организатора передана, вы вышли из встречи. Доступ к обсуждению закрыт."),
  ).toBeVisible();
  await expect(anna.page.getByRole("button", { name: "Присоединиться", exact: true })).toBeVisible();
  await expect(anna.page.getByText("Вы организатор").filter({ visible: true })).toHaveCount(0);

  // Борис — новый организатор; он отменяет встречу.
  await openActivity(boris.page, activityId);
  await expect(boris.page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(boris.page.getByText("Вы организатор").filter({ visible: true })).toBeVisible();
  await expect(boris.page.getByText("1 из 2 идут").first()).toBeVisible();
  await boris.page.getByRole("button", { name: "Отменить встречу" }).click();
  await boris.page.getByRole("button", { name: "Да, отменить встречу" }).click();
  await boris.page.waitForURL(/notice=cancelled/, { timeout: 20_000 });
  await expect(boris.page.getByText("Встреча отменена.", { exact: false }).first()).toBeVisible();
  await expect(boris.page.getByText("Отменена", { exact: true }).first()).toBeVisible();
  await expect(
    boris.page.getByText("Обсуждение доступно только для чтения: активность отменена."),
  ).toBeVisible();
  await expect(boris.page.getByLabel("Сообщение", { exact: true })).toHaveCount(0);
  await expect(boris.page.getByRole("button", { name: "Присоединиться" })).toHaveCount(0);
  await expect(boris.page.getByRole("button", { name: "Покинуть встречу" })).toHaveCount(0);

  // Отменённая встреча недоступна постороннему и бывшему организатору.
  for (const page of [kirill.page, anna.page]) {
    await page.goto(`/activities/${activityId}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Такой страницы нет" })).toBeVisible();
  }

  await Promise.all([
    anna.context.close(),
    boris.context.close(),
    kirill.context.close(),
  ]);
});

test("жалобы, личная блокировка, админка, бан и личные темы оформления", async ({ browser }) => {
  test.setTimeout(210_000);
  const suffix = Date.now().toString(36);
  const activityTitle = `Встреча для жалоб ${suffix}`;

  // Админ создаётся по ADMIN_EMAILS.
  const admin = await newUser(browser, {
    email: "admin@e2e.test",
    name: "Админ E2E",
    bio: "Проверяю жалобы, блокировки и темы оформления.",
  });
  await expect(admin.page.getByRole("link", { name: "Админка" })).toBeVisible();

  const anna = await newUser(browser, { name: "Анна Жалоба", bio: "Организую встречи." });
  const boris = await newUser(browser, { name: "Борис Жалоба", bio: "Хожу на встречи." });

  const activityId = await createMeetup(anna.page, {
    title: activityTitle,
    description: "Тестовая встреча для проверки жалоб, скрытия и блокировок в приложении.",
    maxParticipants: 4,
    place: "Библиотека «Тест», ул. Мира, 3",
  });

  // Обычный пользователь не попадает в админку.
  await anna.page.goto("/admin/reports", { waitUntil: "networkidle" });
  await expect(anna.page).toHaveURL(/\/$/);
  await expect(anna.page.getByRole("heading", { name: "Чем займёмся?" })).toBeVisible();

  // Борис вступает и жалуется на встречу.
  await openActivity(boris.page, activityId);
  await joinActivity(boris.page);
  await boris.page.getByText("Пожаловаться на встречу", { exact: true }).click();
  await boris.page.getByLabel("Причина").selectOption("spam");
  await boris.page.getByLabel("Комментарий").fill("Похоже на спам e2e");
  await boris.page.getByRole("button", { name: "Отправить жалобу" }).click();
  // После действия страница обновляется и показывает статус «жалоба уже отправлена».
  await expect(
    boris.page.getByText("Вы уже отправляли жалобу на эту встречу. Спасибо, мы проверим."),
  ).toBeVisible({ timeout: 15_000 });
  await boris.page.reload({ waitUntil: "networkidle" });
  await expect(
    boris.page.getByText("Вы уже отправляли жалобу на эту встречу. Спасибо, мы проверим."),
  ).toBeVisible();

  // Борис переходит в профиль Анны и жалуется на пользователя.
  await boris.page.getByRole("link", { name: /Организатор: Анна Жалоба/ }).click();
  await boris.page.waitForURL(/\/users\//);
  const annaProfileUrl = boris.page.url();
  await expect(boris.page.getByRole("heading", { level: 1, name: "Анна Жалоба" })).toBeVisible();
  await boris.page.getByText("Пожаловаться на пользователя", { exact: true }).click();
  await boris.page.getByLabel("Причина").selectOption("abuse");
  await boris.page.getByLabel("Комментарий").fill("Грубость в переписке e2e");
  await boris.page.getByRole("button", { name: "Отправить жалобу" }).click();
  await expect(
    boris.page.getByText("Вы уже отправляли жалобу на этого пользователя. Спасибо, мы разберёмся."),
  ).toBeVisible({ timeout: 15_000 });

  // Пока они вместе идут на будущую встречу, блокировка запрещена.
  await boris.page.getByRole("button", { name: "Заблокировать пользователя" }).click();
  await expect(
    boris.page.getByText(
      "Вы вместе участвуете в активной встрече или событии. Сначала выйдите из неё, затем заблокируйте пользователя.",
    ),
  ).toBeVisible();

  // Борис выходит из встречи и блокирует Анну.
  await openActivity(boris.page, activityId);
  await leaveActivity(boris.page);
  await boris.page.goto(annaProfileUrl, { waitUntil: "networkidle" });
  await boris.page.getByRole("button", { name: "Заблокировать пользователя" }).click();
  await boris.page.waitForURL((url) => url.pathname === "/", { timeout: 20_000 });
  await expect(
    boris.page.getByText(
      "Пользователь заблокирован. Его встречи, события и профиль больше не показываются вам.",
    ),
  ).toBeVisible();
  await expect(
    boris.page.getByRole("link", { name: `Подробнее: ${activityTitle}` }),
  ).toHaveCount(0);
  await boris.page.goto(annaProfileUrl, { waitUntil: "networkidle" });
  await expect(boris.page.getByRole("heading", { name: "Такой страницы нет" })).toBeVisible();

  // Разблокировка из профиля.
  await boris.page.goto("/me", { waitUntil: "networkidle" });
  await expect(
    boris.page.getByRole("heading", { name: "Заблокированные пользователи" }),
  ).toBeVisible();
  await expect(boris.page.getByText("Анна Жалоба").first()).toBeVisible();
  await boris.page.getByRole("button", { name: "Разблокировать" }).click();
  await boris.page.waitForURL(/notice=unblocked/, { timeout: 20_000 });
  await expect(
    boris.page.getByText(
      "Пользователь разблокирован — его встречи, события и профиль снова видны.",
    ),
  ).toBeVisible();
  await expect(
    boris.page.getByRole("heading", { name: "Заблокированные пользователи" }),
  ).toHaveCount(0);
  await boris.page.goto(annaProfileUrl, { waitUntil: "networkidle" });
  await expect(boris.page.getByRole("heading", { level: 1, name: "Анна Жалоба" })).toBeVisible();

  // Админ видит обе жалобы и скрывает встречу.
  await admin.page.goto("/admin/reports", { waitUntil: "networkidle" });
  await expect(admin.page.getByRole("heading", { name: "Жалобы пользователей" })).toBeVisible();
  const activityReport = admin.page.locator("article", { hasText: "Похоже на спам e2e" });
  await expect(activityReport).toBeVisible();
  await expect(admin.page.locator("article", { hasText: "Грубость в переписке e2e" })).toBeVisible();

  await activityReport.getByRole("button", { name: "Скрыть из афиши" }).click();
  await activityReport.getByRole("button", { name: "Точно скрыть?" }).click();
  await expect(admin.page.locator("article", { hasText: "Похоже на спам e2e" })).toHaveCount(0, {
    timeout: 15_000,
  });

  // Отклоняем жалобу на пользователя.
  const userReport = admin.page.locator("article", { hasText: "Грубость в переписке e2e" });
  await userReport.getByRole("button", { name: "Отклонить", exact: true }).click();
  await expect(admin.page.locator("article", { hasText: "Грубость в переписке e2e" })).toHaveCount(0, {
    timeout: 15_000,
  });
  await admin.page.getByRole("tab", { name: /Отклонённые/ }).click();
  await expect(admin.page).toHaveURL(/status=dismissed/);
  const dismissedReport = admin.page.locator("article", { hasText: "Грубость в переписке e2e" });
  await expect(dismissedReport).toBeVisible();
  await expect(dismissedReport.getByText("Отклонена")).toBeVisible();

  await admin.page.getByRole("tab", { name: /Рассмотренные/ }).click();
  await expect(admin.page).toHaveURL(/status=reviewed/);
  const reviewed = admin.page.locator("article", { hasText: "Похоже на спам e2e" });
  await expect(reviewed).toBeVisible();
  await expect(reviewed.getByText("Скрыто из афиши")).toBeVisible();

  // Скрытая встреча исчезла из афиши для гостя.
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto("/", { waitUntil: "networkidle" });
  await expect(
    guestPage.getByRole("link", { name: `Подробнее: ${activityTitle}` }),
  ).toHaveCount(0);

  // Бан Анны через админку.
  await admin.page.goto("/admin/users", { waitUntil: "networkidle" });
  await expect(admin.page.getByRole("heading", { name: "Пользователи", exact: true })).toBeVisible();
  const annaRow = admin.page.locator("article", { hasText: anna.email });
  await annaRow.getByRole("button", { name: "Заблокировать", exact: true }).click();
  await annaRow.getByRole("button", { name: "Точно заблокировать?" }).click();
  await expect(annaRow.getByText("Забанен").first()).toBeVisible({ timeout: 15_000 });
  await expect(annaRow.getByRole("button", { name: "Разблокировать" })).toBeVisible();

  // Старая сессия Анны завершена, вход запрещён.
  await anna.page.goto("/me", { waitUntil: "networkidle" });
  await expect(anna.page).toHaveURL(/\/login\?next=/);
  const loginAttempt = await browser.newContext();
  const loginPage = await loginAttempt.newPage();
  await loginPage.goto("/login", { waitUntil: "networkidle" });
  await loginPage.getByLabel("Email").fill(anna.email);
  await loginPage.getByLabel("Пароль").fill("password123");
  await loginPage.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(loginPage.getByText("Аккаунт заблокирован администратором.")).toBeVisible();

  // Разбан возвращает вход.
  await admin.page.reload({ waitUntil: "networkidle" });
  const annaRowAfter = admin.page.locator("article", { hasText: anna.email });
  await annaRowAfter.getByRole("button", { name: "Разблокировать" }).click();
  await expect(annaRowAfter.getByRole("button", { name: "Заблокировать", exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(annaRowAfter.getByText("Забанен")).toHaveCount(0);
  await loginPage.goto("/login", { waitUntil: "networkidle" });
  await loginPage.getByLabel("Email").fill(anna.email);
  await loginPage.getByLabel("Пароль").fill("password123");
  await loginPage.getByRole("button", { name: "Войти", exact: true }).click();
  await loginPage.waitForURL((url) => url.pathname === "/", { timeout: 20_000 });
  await expect(loginPage.getByRole("heading", { name: "Чем займёмся?" })).toBeVisible();

  // Личная тема оформления: выбор в настройках, по умолчанию — Clean Blue.
  await guestPage.goto("/settings", { waitUntil: "networkidle" });
  await expect(guestPage.locator("html")).toHaveAttribute("data-theme", "clean-blue");
  await expect(
    guestPage.getByRole("heading", { name: "Оформление приложения" }),
  ).toBeVisible();
  await expect(guestPage.locator("section.theme-frame")).toHaveCount(5);

  const redSection = guestPage.locator("section", {
    has: guestPage.getByRole("heading", { name: "Tinder Red", exact: true }),
  });
  await redSection.getByRole("button", { name: "Выбрать «Tinder Red»" }).click();
  await expect(guestPage.locator("html")).toHaveAttribute("data-theme", "tinder-red", {
    timeout: 15_000,
  });
  await expect(
    guestPage.getByText("Тема сохранена. Она применяется только в этом браузере"),
  ).toBeVisible();

  // Выбор сохраняется в этом браузере и переживает переходы и перезагрузку.
  await guestPage.goto("/", { waitUntil: "networkidle" });
  await expect(guestPage.locator("html")).toHaveAttribute("data-theme", "tinder-red");
  await guestPage.reload({ waitUntil: "networkidle" });
  await expect(guestPage.locator("html")).toHaveAttribute("data-theme", "tinder-red");

  // Другой браузер видит тему по умолчанию — настройка личная, не глобальная.
  const otherThemeCtx = await browser.newContext();
  const otherThemePage = await otherThemeCtx.newPage();
  await otherThemePage.goto("/", { waitUntil: "networkidle" });
  await expect(otherThemePage.locator("html")).toHaveAttribute("data-theme", "clean-blue");
  await otherThemeCtx.close();

  // Возвращаем тему по умолчанию в гостевом браузере.
  await guestPage.goto("/settings", { waitUntil: "networkidle" });
  const blueSection = guestPage.locator("section", {
    has: guestPage.getByRole("heading", { name: "Чистый синий", exact: true }),
  });
  await blueSection.getByRole("button", { name: "Выбрать «Чистый синий»" }).click();
  await expect(guestPage.locator("html")).toHaveAttribute("data-theme", "clean-blue", {
    timeout: 15_000,
  });

  await Promise.all([
    admin.context.close(),
    anna.context.close(),
    boris.context.close(),
    guest.close(),
    loginAttempt.close(),
  ]);
});
