import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/next-path";
import { firstParam } from "@/lib/utils";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Регистрация" };

export default async function SignupPage({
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
  const loginHref = next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login";

  return (
    <AuthShell
      title="Давайте знакомиться"
      subtitle="Один шаг до компании: создайте аккаунт, выберите имя и аватар — и вперёд к живым планам."
      asideTitle="Не «как-нибудь потом», а в эту субботу."
      asideText="Открытая афиша покажет, куда можно пойти с другими. А если идеи нет — придумайте свою встречу или добавьте событие."
      points={[
        "Бесплатно и без подписок",
        "Только общественные места и понятные правила",
        "Чат есть только у участников конкретной встречи",
      ]}
    >
      <SignUpForm next={next} />
      <p className="mt-6 text-sm text-muted">
        Уже есть аккаунт?{" "}
        <Link href={loginHref} className="font-semibold text-accent no-underline hover:underline">
          Войти
        </Link>
      </p>
    </AuthShell>
  );
}
