import type { Metadata } from "next";
import Link from "next/link";
import { firstParam } from "@/lib/utils";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { NoticeBanner } from "@/components/ui/notice-banner";

export const metadata: Metadata = { title: "Новый пароль" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = firstParam(params.token)?.trim() ?? "";

  return (
    <AuthShell
      title="Новый пароль"
      subtitle="Придумайте новый пароль. После сохранения все старые входы завершатся."
      asideTitle="Спокойно, доступ почти восстановлен."
      asideText="Пароль должен быть от 8 до 72 символов. Лучше не использовать тот же, что на других сайтах."
      points={[
        "Ссылка одноразовая",
        "После смены пароля нужно войти заново",
        "Если ссылка устарела, запросите новую",
      ]}
    >
      {token ? (
        <>
          <ResetPasswordForm token={token} />
          <p className="mt-6 text-sm text-muted">
            <Link href="/forgot-password" className="font-semibold text-accent no-underline hover:underline">
              Запросить новую ссылку
            </Link>{" "}
            или{" "}
            <Link href="/login" className="font-semibold text-accent no-underline hover:underline">
              войти
            </Link>
          </p>
        </>
      ) : (
        <>
          <NoticeBanner tone="error">
            В ссылке нет токена сброса. Откройте письмо ещё раз или запросите новую ссылку.
          </NoticeBanner>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/forgot-password" className="btn btn-primary">
              Запросить ссылку
            </Link>
            <Link href="/login" className="btn btn-outline">
              Ко входу
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
}
