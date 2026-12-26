import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeNextPath } from "@/lib/next-path";
import { firstParam } from "@/lib/utils";
import { ProfileForm } from "@/components/forms/profile-form";

export const metadata: Metadata = { title: "Знакомство" };

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.displayName.trim()) redirect(next === "/" ? "/me" : next);

  return (
    <div className="container-narrow py-8 sm:py-12">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Шаг 2 из 2</p>
        <h1 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">Как вас показать другим?</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          Выберите имя, пару слов о себе и аватар: можно загрузить своё фото или собрать
          иллюстрированный вариант. Так участникам будет проще понять, кто вы, и решиться на
          встречу.
        </p>
      </div>
      <div className="card p-5 sm:p-7">
        <ProfileForm
          mode="onboarding"
          initialName={user.displayName}
          initialBio={user.bio}
          initialAvatarConfig={user.avatarConfig ?? ""}
          initialAvatarImage={user.avatarImage}
          next={next}
        />
      </div>
    </div>
  );
}
