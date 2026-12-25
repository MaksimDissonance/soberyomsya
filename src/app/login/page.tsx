import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogIn } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/next-path";
import { firstParam } from "@/lib/utils";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";
import { demoSignInAction } from "@/app/actions/auth";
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
  const demoMissing = firstParam(params.demo) === "missing";
  const showDemoLogin = process.env.NODE_ENV !== "production";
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

      {showDemoLogin && (
        <section
          className="mt-7 rounded-[var(--radius-control)] border p-4"
          style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}
          aria-label="Демо-вход"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-ink">Демо-вход для локальной проверки</h2>
            <span className="badge badge-neutral">только в dev</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Один клик — и вы уже в аккаунте, без ввода пароля. Вручную подойдёт любой адрес ниже,
            пароль у всех демо-аккаунтов: <strong className="text-ink">{DEMO_PASSWORD}</strong>.
          </p>

          {demoMissing && (
            <NoticeBanner tone="warning" className="mt-3">
              Демо-аккаунты не найдены в базе. Выполните <code>npm run seed</code> в терминале и
              обновите страницу.
            </NoticeBanner>
          )}

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((account) => (
              <form key={account.key} action={demoSignInAction}>
                <input type="hidden" name="demoKey" value={account.key} />
                <button
                  type="submit"
                  className="flex h-full w-full items-center justify-between gap-2 rounded-[var(--radius-control)] border px-3 py-2.5 text-left transition-colors hover:border-ink"
                  style={{ borderColor: "var(--border)", background: "var(--surface)" }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {account.label}
                    </span>
                    <span className="block truncate text-xs text-muted">{account.hint}</span>
                  </span>
                  <LogIn size={15} className="shrink-0 text-accent" aria-hidden="true" />
                </button>
              </form>
            ))}
          </div>
          <p className="mt-3 break-words text-xs leading-relaxed text-muted">
            Вручную, например: <strong className="text-ink">admin@example.com</strong> /{" "}
            <strong className="text-ink">{DEMO_PASSWORD}</strong>. На чистом клоне сначала выполните{" "}
            <code>npm run seed</code>.
          </p>
        </section>
      )}
    </AuthShell>
  );
}
