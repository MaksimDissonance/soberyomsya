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
  const organizerCta = page.locator("main").getByRole("link", { name: "Создать встречу" }).first();
  const organizerHref = await organizerCta.getAttribute("href");
  expect(organizerHref).toContain("category=board_games");
  expect(organizerHref).toContain("utm_source=vk");
  await organizerCta.click();
  await page.waitForURL(/\/activities\/new/);
  await expect(page).toHaveURL(/category=board_games/);
  await expect(page.getByLabel("Категория")).toHaveValue("board_games");
  await expect(page.getByLabel("Название")).toBeVisible();

  // Health-check и базовые заголовки безопасности.
  const health = await page.request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ ok: true, db: "ok" });
  const home = await page.request.get("/");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  expect(home.headers()["x-frame-options"]).toBe("DENY");
  expect(home.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");

  // Публичный API для будущего мобильного приложения.
  const catalogResponse = await page.request.get("/api/v1/activities?category=board_games");
  expect(catalogResponse.status()).toBe(200);
  const catalog = (await catalogResponse.json()) as {
    activities: Array<{ id: string; category: string; title: string }>;
    cities: string[];
    districts: string[];
  };
  expect(Array.isArray(catalog.activities)).toBe(true);
  expect(catalog.activities.every((item) => item.category === "board_games")).toBe(true);
  const first = catalog.activities[0];
  if (first) {
    const detailsResponse = await page.request.get(`/api/v1/activities/${first.id}`);
    expect(detailsResponse.status()).toBe(200);
    expect((await detailsResponse.json()).title).toBe(first.title);
  }
  const missing = await page.request.get("/api/v1/activities/does-not-exist");
  expect(missing.status()).toBe(404);

  await context.close();
});

test("в шапке доступны основные действия, «Найти событие» открывает события", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: "Настолки в Москве" }).first()).toBeVisible();
  const findEvent = page.getByRole("link", { name: "Найти событие" }).first();
  await expect(findEvent).toBeVisible();
  await expect(page.getByRole("link", { name: "Создать встречу" }).first()).toBeVisible();
  await findEvent.click();
  await expect(page).toHaveURL(/type=event/);
  await expect(page.getByRole("link", { name: "События", exact: true })).toHaveAttribute(
    "data-active",
    "true",
  );
});
