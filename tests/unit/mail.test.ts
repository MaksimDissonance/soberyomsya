import { afterEach, describe, expect, it } from "vitest";
import { buildResetUrl, canShowLocalResetLink, isSmtpConfigured } from "@/lib/mail";

const ORIGINAL_ENV = {
  NODE_ENV: process.env.NODE_ENV,
  SMTP_HOST: process.env.SMTP_HOST,
  APP_URL: process.env.APP_URL,
};

function restoreEnv(): void {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(restoreEnv);

describe("локальный режим сброса пароля", () => {
  it("показывает ссылку только вне production и без SMTP", () => {
    Object.assign(process.env, { NODE_ENV: "development" });
    delete process.env.SMTP_HOST;
    expect(isSmtpConfigured()).toBe(false);
    expect(canShowLocalResetLink()).toBe(true);

    Object.assign(process.env, { NODE_ENV: "production" });
    expect(canShowLocalResetLink()).toBe(false);
    expect(canShowLocalResetLink()).toBe(false);

    Object.assign(process.env, {
      NODE_ENV: "development",
      SMTP_HOST: "smtp.example.com",
    });
    expect(isSmtpConfigured()).toBe(true);
    expect(canShowLocalResetLink()).toBe(false);
  });

  it("строит ссылку сброса от APP_URL и кодирует токен", () => {
    Object.assign(process.env, { APP_URL: "https://soberyomsya.example/" });
    expect(buildResetUrl("token with space")).toBe(
      "https://soberyomsya.example/reset-password?token=token%20with%20space",
    );

    delete process.env.APP_URL;
    expect(buildResetUrl("abc")).toBe("http://localhost:3000/reset-password?token=abc");
  });
});
