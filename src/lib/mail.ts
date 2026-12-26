import nodemailer from "nodemailer";

function smtpFrom(): string {
  return process.env.SMTP_FROM?.trim() || "Соберёмся <no-reply@localhost>";
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim());
}

export function canShowLocalResetLink(): boolean {
  return process.env.NODE_ENV !== "production" && !isSmtpConfigured();
}

export function buildResetUrl(token: string): string {
  const base = (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}/reset-password?token=${encodeURIComponent(token)}`;
}

export function appUrl(path = "/"): string {
  const base = (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function sendEmail(message: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  if (!isSmtpConfigured()) {
    throw new Error("SMTP не настроен: заполните SMTP_HOST и SMTP_FROM.");
  }
  const port = Number(process.env.SMTP_PORT ?? "587") || 587;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure,
    auth: user ? { user, pass: process.env.SMTP_PASSWORD ?? "" } : undefined,
  });

  await transporter.sendMail({
    from: smtpFrom(),
    to: message.to,
    subject: message.subject,
    text: message.text,
  });
}

export async function sendPasswordResetEmail(options: {
  to: string;
  displayName: string;
  resetUrl: string;
}): Promise<void> {
  const name = options.displayName.trim() || "друг";
  await sendEmail({
    to: options.to,
    subject: "Сброс пароля в «Соберёмся»",
    text: [
      `Здравствуйте, ${name}!`,
      "",
      "Вы запросили сброс пароля в «Соберёмся». Ссылка действует 1 час и срабатывает один раз:",
      options.resetUrl,
      "",
      "Если вы не запрашивали сброс, просто проигнорируйте это письмо. Пароль останется прежним.",
    ].join("\n"),
  });
}
