import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Восстановление пароля" };

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");

  return (
    <AuthShell
      title="Забыли пароль?"
      subtitle="Укажите email аккаунта — мы поможем вернуть доступ."
      asideTitle="Вернём доступ без лишних нервов."
      asideText="Ссылка для сброса действует один час и срабатывает один раз. После смены пароля все старые входы завершатся."
      points={[
        "Письмо уходит только на email аккаунта",
        "Ссылка одноразовая и быстро истекает",
        "Если письмо не пришло, проверьте «Спам» и запросите ещё раз",
      ]}
    >
      <ForgotPasswordForm />
      <p className="mt-6 text-sm text-muted">
        Вспомнили пароль?{" "}
        <Link href="/login" className="font-semibold text-accent no-underline hover:underline">
          Войти
        </Link>
      </p>
    </AuthShell>
  );
}
