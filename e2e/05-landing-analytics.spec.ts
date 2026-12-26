import { expect, test } from "@playwright/test";
import { registerUser } from "./helpers";

test("лендинг по настолкам: UTM передаётся в CTA, категория подставляется в форму", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const context = await browser.newContext();
  const page = await context.newPage();

  // Гость открывает лендинг с рекламной меткой.
  await page.goto(
    "/board-games?utm_source=vk&utm_medium=social&utm_campaign=e2e_launch&utm_content=post_1",
    { waitUntil: "networkidle" },
  );
  await expect(
    page.getByRole("heading", { level: 1, name: /Не с кем играть в настолки/ }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Частые вопросы" })).toBeVisible();

  const createCta = page.getByRole("link", { name: "Создать свою игру" });
  await expect(createCta).toBeVisible();
  const createHref = await createCta.getAttribute("href");
  expect(createHref).toContain("/activities/new");
  expect(createHref).toContain("kind=meetup");
  expect(createHref).toContain("category=board_games");
  expect(createHref).toContain("utm_source=vk");
  expect(createHref).toContain("utm_campaign=e2e_launch");

  // После регистрации пользователь возвращается на лендинг и создаёт встречу с нужной категорией.
  await registerUser(page, { name: "Лендинг Тест" });
  await page.goto(
    "/board-games?utm_source=vk&utm_medium=social&utm_campaign=e2e_launch",
    { waitUntil: "networkidle" },
  );
  const organizerCta = page.getByRole("link", { name: "Создать встречу" }).first();
  const organizerHref = await organizerCta.getAttribute("href");
  expect(organizerHref).toContain("category=board_games");
  expect(organizerHref).toContain("utm_source=vk");
  await organizerCta.click();
  await page.waitForURL(/\/activities\/new/);
  await expect(page).toHaveURL(/category=board_games/);
  await expect(page.getByLabel("Категория")).toHaveValue("board_games");
  await expect(page.getByLabel("Название")).toBeVisible();

  await context.close();
});
