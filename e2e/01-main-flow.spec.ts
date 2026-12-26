import { expect, test } from "@playwright/test";
import {
  createEvent,
  createMeetup,
  futureDate,
  joinActivity,
  login,
  logout,
  registerUser,
  sendChatMessage,
  signUp,
  uniqueEmail,
} from "./helpers";

test.describe.configure({ mode: "serial" });

test("основной сценарий: регистрация, создание, фильтры, присоединение, чат, выход и событие", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const suffix = Date.now().toString(36);
  const meetupTitle = `Настолки для новичков ${suffix}`;
  const eventTitle = `Выставка современного искусства ${suffix}`;
  const emailA = uniqueEmail("anna");
  const emailB = uniqueEmail("boris");

  const contextA = await browser.newContext();
  const pageA = await contextA.newPage();

  // 1. Гость видит пустую афишу и понятные призывы к действию.
  await pageA.goto("/", { waitUntil: "networkidle" });
  await expect(pageA.getByRole("heading", { name: "Чем займёмся?" })).toBeVisible();
  await expect(pageA.getByRole("heading", { name: "Пока ни одной встречи или события" })).toBeVisible();
  await expect(pageA.getByRole("link", { name: "Войти" })).toBeVisible();

  // 2. Регистрация A, онбординг с аватаром.
  await signUp(pageA, { email: emailA });
  await expect(pageA.getByRole("heading", { name: "Как вас показать другим?" })).toBeVisible();
  await pageA.getByLabel("Отображаемое имя").fill("Аня Орлова");
  await pageA.getByLabel("О себе", { exact: true }).fill("Люблю настолки и новые знакомства.");
  await pageA.getByLabel("Причёска").selectOption("bob");
  await pageA.getByRole("button", { name: "Рыжие" }).click();
  await pageA.getByLabel("Очки").selectOption("round");
  await pageA.getByRole("button", { name: "Сохранить и продолжить" }).click();
  await pageA.waitForURL((url) => url.pathname === "/", { timeout: 20_000 });
  await expect(pageA.getByRole("link", { name: "Аня Орлова" })).toBeVisible();

  // 3. A создаёт встречу и сразу пишет в чат.
  const meetupId = await createMeetup(pageA, {
    title: meetupTitle,
    description: "Играем в лёгкие настолки, опыт не нужен. Приходите знакомиться и играть.",
    category: "board_games",
    place: "Кафе «Тест», ул. Примерная, 1",
    maxParticipants: 4,
  });
  await expect(pageA.getByRole("heading", { level: 1, name: meetupTitle })).toBeVisible();
  await expect(
    pageA.getByText("Встреча создана. Вы организатор и уже в списке участников."),
  ).toBeVisible();
  await expect(pageA.getByText("1 из 4 идут").first()).toBeVisible();
  await expect(pageA.getByRole("button", { name: "Отменить встречу" })).toBeVisible();
  await expect(pageA.getByText("Сообщений пока нет")).toBeVisible();
  await sendChatMessage(pageA, "Привет! Возьму «Каркассон».");

  // 4. Афиша и фильтры.
  await pageA.goto("/", { waitUntil: "networkidle" });
  const meetupCard = pageA.getByRole("link", { name: `Подробнее: ${meetupTitle}` });
  await expect(meetupCard).toBeVisible();
  await expect(pageA.getByText("Настольные игры").first()).toBeVisible();
  await expect(pageA.getByText("1 из 4").first()).toBeVisible();

  await pageA.getByRole("link", { name: "События", exact: true }).click();
  await expect(pageA).toHaveURL(/type=event/);
  await expect(pageA.getByRole("heading", { name: "Ничего не нашлось" })).toBeVisible();
  await pageA.getByRole("link", { name: "Всё", exact: true }).click();
  await expect(pageA).not.toHaveURL(/type=/);
  await expect(meetupCard).toBeVisible();

  await pageA.getByRole("link", { name: "Настольные игры", exact: true }).click();
  await expect(pageA).toHaveURL(/category=board_games/);
  await expect(meetupCard).toBeVisible();
  await pageA.getByRole("link", { name: "Все категории", exact: true }).click();
  await expect(pageA).not.toHaveURL(/category=/);

  await pageA.getByRole("button", { name: /^Город/ }).click();
  const cityDialog = pageA.getByRole("dialog", { name: "Выберите город" });
  await expect(cityDialog).toBeVisible();
  await cityDialog.getByRole("option", { name: "Москва", exact: true }).click();
  await expect(pageA).toHaveURL(/city=/);
  await expect(cityDialog).toHaveCount(0);
  await expect(meetupCard).toBeVisible();

  const meetupDate = futureDate(3, "19:00").date;
  await pageA.getByRole("button", { name: /^Дата/ }).click();
  const dateDialog = pageA.getByRole("dialog", { name: "Выберите дату" });
  await expect(dateDialog).toBeVisible();
  await dateDialog.getByLabel("Дата").fill(meetupDate);
  await dateDialog.getByRole("button", { name: "Применить" }).click();
  await expect(pageA).toHaveURL(new RegExp(`date=${meetupDate}`));
  await expect(meetupCard).toBeVisible();

  await pageA.getByRole("link", { name: "Сбросить всё" }).click();
  await expect(pageA).not.toHaveURL(/city=|date=/);
  await expect(meetupCard).toBeVisible();

  // 5. A добавляет событие.
  const eventId = await createEvent(pageA, {
    title: eventTitle,
    description: "Идём вместе на выставку современного искусства, после обсудим увиденное за кофе.",
    category: "culture",
    place: "Галерея «Тест», ул. Примерная, 5",
    sourceUrl: "https://example.com/e2e-exhibition",
  });
  await expect(pageA.getByRole("heading", { level: 1, name: eventTitle })).toBeVisible();
  await expect(
    pageA.getByText("Событие добавлено. Вы автор и уже в списке идущих."),
  ).toBeVisible();
  await expect(pageA.getByRole("link", { name: "Страница события или билеты" })).toHaveAttribute(
    "href",
    "https://example.com/e2e-exhibition",
  );
  await expect(pageA.getByText("1 идёт").first()).toBeVisible();

  // 6. A выходит, B регистрируется в отдельном браузерном контексте.
  await logout(pageA);
  await expect(pageA.getByText("Вы вышли из аккаунта.")).toBeVisible();
  await expect(pageA.getByRole("link", { name: "Войти" })).toBeVisible();

  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  await registerUser(pageB, { email: emailB, name: "Борис Тестов", bio: "Люблю настолки и выставки." });

  await pageB.goto("/", { waitUntil: "networkidle" });
  const meetupCardB = pageB.getByRole("link", { name: `Подробнее: ${meetupTitle}` });
  await expect(meetupCardB).toBeVisible();
  await expect(pageB.getByRole("link", { name: `Подробнее: ${eventTitle}` })).toBeVisible();

  // 7. B присоединяется к встрече и пишет в чат.
  await meetupCardB.click();
  await pageB.waitForURL(new RegExp(`/activities/${meetupId}`));
  await joinActivity(pageB);
  await expect(
    pageB.getByText("Вы присоединились к встрече. Теперь вам доступно обсуждение."),
  ).toBeVisible();
  await expect(pageB.getByText("2 из 4 идут").first()).toBeVisible();
  await expect(pageB.getByText("Вы идёте").first()).toBeVisible();
  await expect(pageB.getByLabel("Сообщение", { exact: true })).toBeVisible();
  await sendChatMessage(pageB, "Привет! Возьму «Каркассон».");
  await expect(pageB.getByText("Борис Тестов").first()).toBeVisible();

  // 8. A входит снова, видит B и его сообщение, отвечает.
  await login(pageA, emailA);
  await pageA.goto(`/activities/${meetupId}`, { waitUntil: "networkidle" });
  await expect(pageA.getByText("2 из 4 идут").first()).toBeVisible();
  await expect(pageA.getByText("Борис Тестов").first()).toBeVisible();
  await expect(pageA.getByText("Привет! Возьму «Каркассон».").first()).toBeVisible();
  await sendChatMessage(pageA, "Отлично, до встречи в субботу!");

  // 9. B получает ответ без перезагрузки — работает опрос чата.
  await expect(
    pageB.getByText("Отлично, до встречи в субботу!", { exact: true }).first(),
  ).toBeVisible({ timeout: 12_000 });

  // 10. B выходит из встречи: чат закрывается, счётчик уменьшается.
  await pageB.getByRole("button", { name: "Покинуть встречу" }).click();
  await pageB.getByRole("button", { name: "Да, выйти" }).click();
  await pageB.waitForURL(/notice=left/, { timeout: 20_000 });
  await expect(
    pageB.getByText("Вы вышли из встречи. Доступ к обсуждению закрыт."),
  ).toBeVisible();
  await expect(pageB.getByRole("button", { name: "Присоединиться" })).toBeVisible();
  await expect(pageB.getByLabel("Сообщение", { exact: true })).toHaveCount(0);
  await expect(pageB.getByText(/Обсуждение доступно только участникам/)).toBeVisible();

  await pageA.reload({ waitUntil: "networkidle" });
  await expect(pageA.getByText("1 из 4 идут").first()).toBeVisible();
  const participantsSection = pageA.locator("section", {
    has: pageA.getByRole("heading", { name: "Участники" }),
  });
  await expect(participantsSection.getByText("Борис Тестов")).toHaveCount(0);
  await expect(pageA.getByText("Привет! Возьму «Каркассон».").first()).toBeVisible();

  // 11. B ищет событие через фильтр «События» и идёт на него.
  await pageB.goto("/", { waitUntil: "networkidle" });
  await pageB.getByRole("link", { name: "События", exact: true }).click();
  await expect(pageB).toHaveURL(/type=event/);
  await expect(pageB.getByRole("link", { name: `Подробнее: ${meetupTitle}` })).toHaveCount(0);
  const eventCardB = pageB.getByRole("link", { name: `Подробнее: ${eventTitle}` });
  await expect(eventCardB).toBeVisible();
  await eventCardB.click();
  await pageB.waitForURL(new RegExp(`/activities/${eventId}`));
  await joinActivity(pageB);
  await expect(
    pageB.getByText("Вы идёте на событие. Теперь вам доступно обсуждение."),
  ).toBeVisible();
  await expect(pageB.getByText("Вы идёте").first()).toBeVisible();
  await expect(pageB.getByText("2 идут").first()).toBeVisible();
  await sendChatMessage(pageB, "Я приду пораньше, до встречи!");

  await contextA.close();
  await contextB.close();
});
