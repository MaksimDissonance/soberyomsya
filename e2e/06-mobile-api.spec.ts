import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("мобильный API: регистрация, профиль, афиша, участие и выход", async ({ request }) => {
  test.setTimeout(120_000);
  const email = `mobile.${Date.now()}@e2e.test`;
  const password = "password123";

  // Без подтверждения 14+ и согласия регистрация отклоняется.
  let response = await request.post("/api/v1/auth/register", {
    data: { email, password },
  });
  expect(response.status()).toBe(400);
  expect((await response.json()).fieldErrors.ageConfirmed).toBeTruthy();

  // Успешная регистрация выдаёт bearer-токен.
  response = await request.post("/api/v1/auth/register", {
    data: { email, password, ageConfirmed: true, termsAccepted: true },
  });
  expect(response.status()).toBe(201);
  const registered = (await response.json()) as { token: string; user: { email: string } };
  expect(registered.token).toBeTruthy();
  expect(registered.user.email).toBe(email);
  const headers = { Authorization: `Bearer ${registered.token}` };

  // Профиль и его обновление.
  response = await request.get("/api/v1/me", { headers });
  expect(response.status()).toBe(200);
  response = await request.patch("/api/v1/me", {
    headers,
    data: { displayName: "Мобильный Тест", bio: "Проверяю API для приложения." },
  });
  expect(response.status()).toBe(200);
  expect((await response.json()).user).toMatchObject({
    displayName: "Мобильный Тест",
    bio: "Проверяю API для приложения.",
  });

  // Загрузка фото-аватара через API и его раздача.
  const imageBytes = fs.readFileSync(path.resolve("e2e/fixtures/avatar.png"));
  response = await request.post("/api/v1/me/avatar", {
    headers,
    multipart: {
      avatar: { name: "avatar.png", mimeType: "image/png", buffer: imageBytes },
    },
  });
  expect(response.status()).toBe(200);
  const avatar = (await response.json()) as { avatarImage: string };
  expect(avatar.avatarImage).toMatch(/\.webp$/);
  response = await request.get(`/api/avatar-image/${avatar.avatarImage}`);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/webp");
  response = await request.get("/api/v1/me", { headers });
  expect((await response.json()).user.avatarImage).toBe(avatar.avatarImage);
  response = await request.delete("/api/v1/me/avatar", { headers });
  expect(response.status()).toBe(200);
  expect((await response.json()).avatarImage).toBeNull();
  response = await request.get(`/api/avatar-image/${avatar.avatarImage}`);
  expect(response.status()).toBe(404);

  // Неавторизованный вход в защищённые методы запрещён.
  response = await request.get("/api/v1/me");
  expect(response.status()).toBe(401);
  response = await request.post("/api/v1/auth/login", {
    data: { email, password: "wrong-password" },
  });
  expect(response.status()).toBe(401);

  // Публичная афиша и карточка встречи.
  response = await request.get("/api/v1/activities");
  expect(response.status()).toBe(200);
  const catalog = (await response.json()) as {
    activities: Array<{
      id: string;
      kind: string;
      availability: string;
      title: string;
    }>;
  };
  expect(catalog.activities.length).toBeGreaterThan(0);
  const joinable = catalog.activities.find((item) => item.availability !== "full");
  expect(joinable).toBeTruthy();
  if (!joinable) return;

  response = await request.get(`/api/v1/activities/${joinable.id}`, { headers });
  expect(response.status()).toBe(200);
  expect((await response.json()).title).toBe(joinable.title);

  // Участие и выход.
  response = await request.post(`/api/v1/activities/${joinable.id}/join`);
  expect(response.status()).toBe(401);
  response = await request.post(`/api/v1/activities/${joinable.id}/join`, { headers });
  expect(response.status()).toBe(200);
  expect((await response.json()).activity.viewer.isParticipant).toBe(true);

  response = await request.get("/api/v1/me/activities", { headers });
  expect(response.status()).toBe(200);
  expect((await response.json()).upcoming.length).toBeGreaterThan(0);

  response = await request.post(`/api/v1/activities/${joinable.id}/leave`, { headers });
  expect(response.status()).toBe(200);
  expect((await response.json()).activity.viewer.isParticipant).toBe(false);

  // Выход отзывает токен.
  response = await request.post("/api/v1/auth/logout", { headers });
  expect(response.status()).toBe(200);
  response = await request.get("/api/v1/me", { headers });
  expect(response.status()).toBe(401);
});
