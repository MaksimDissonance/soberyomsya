import path from "node:path";
import { expect, test } from "@playwright/test";
import { registerUser } from "./helpers";

test("пользователь загружает своё фото-аватар, сохраняет профиль и может удалить фото", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const context = await browser.newContext();
  const page = await context.newPage();
  await registerUser(page, { name: "Фото Профиль", bio: "Проверяю загрузку аватара." });

  await page.goto("/me/edit", { waitUntil: "networkidle" });
  const fileInput = page.locator('input[type="file"]');
  await expect(fileInput).toHaveCount(1);

  // Клиентская проверка формата: текстовый файл не принимается.
  await fileInput.setInputFiles({
    name: "not-photo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("это не картинка"),
  });
  await expect(page.getByText("Можно загрузить только JPG, PNG или WebP.")).toBeVisible();

  // Загружаем настоящее изображение.
  await fileInput.setInputFiles(path.resolve("e2e/fixtures/avatar.png"));
  await expect(page.getByText("Фото обновлено.")).toBeVisible({ timeout: 15_000 });
  const preview = page.getByAltText("Предпросмотр аватара");
  const previewSrc = await preview.getAttribute("src");
  expect(previewSrc).toMatch(/^\/api\/avatar-image\/.+\.webp$/);
  const imageResponse = await page.request.get(previewSrc!);
  expect(imageResponse.status()).toBe(200);
  expect(imageResponse.headers()["content-type"]).toContain("image/webp");

  // Фото в шапке обновилось без перезагрузки.
  await expect(page.locator('header img[src^="/api/avatar-image/"]').first()).toBeVisible({
    timeout: 10_000,
  });

  // Сохранение имени/био не сбрасывает загруженное фото.
  await page.getByLabel("Отображаемое имя").fill("Фото Профиль Обновлённый");
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await page.waitForURL(/\/me\?notice=profile-updated/, { timeout: 20_000 });
  await expect(page.locator('main img[src^="/api/avatar-image/"]').first()).toBeVisible();

  // Удаляем фото и возвращаемся к иллюстрированному аватару.
  await page.goto("/me/edit", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Удалить фото" }).click();
  await expect(page.getByText("Фото удалено")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('img[alt="Предпросмотр аватара"]')).toHaveAttribute(
    "src",
    /^data:image\/svg\+xml/,
  );
  await expect(page.locator('header img[src^="/api/avatar-image/"]')).toHaveCount(0, {
    timeout: 10_000,
  });

  await context.close();
});
