import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/next-path";
import { firstParam } from "@/lib/utils";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/auth-forms";
import { NoticeBanner } from "@/components/ui/notice-banner";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));
  const user = await getCurrentUser();
  if (user) {
    redirect(
      user.displayName.trim()
        ? next
        : `/welcome${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`,
    );
  }
  const resetDone = firstParam(params.reset) === "1";
  const signupHref = next !== "/" ? `/signup?next=${encodeURIComponent(next)}` : "/signup";

  return (
    <AuthShell
      title="С возвращением"
      subtitle="Войдите, чтобы присоединяться к встречам и обсуждать детали."
      asideTitle="Планы становятся реальнее, когда есть компания."
      asideText="«Соберёмся» помогает быстро найти людей для конкретного дела — и не утонуть в бесконечной переписке."
      points={[
        "Присоединяйтесь к встречам и событиям в один клик",
        "Обсуждайте детали в чате участников",
        "Создавайте свои встречи и события",
      ]}
    >
      {resetDone && (
        <NoticeBanner tone="success" className="mb-4">
          Пароль изменён. Войдите с новым паролем — старые сессии завершены.
        </NoticeBanner>
      )}
      <SignInForm next={next} />
      <p className="mt-6 text-sm text-muted">
        Нет аккаунта?{" "}
        <Link href={signupHref} className="font-semibold text-accent no-underline hover:underline">
          Создать аккаунт
        </Link>
      </p>
    </AuthShell>
  );
}
