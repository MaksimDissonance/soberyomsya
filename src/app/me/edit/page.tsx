import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireCompleteUserPage } from "@/lib/auth/current-user";
import { ProfileForm } from "@/components/forms/profile-form";

export const metadata: Metadata = { title: "Редактировать профиль" };

export default async function EditProfilePage() {
  const user = await requireCompleteUserPage("/me/edit");
  return (
    <div className="container-narrow py-8 sm:py-10">
      <Link
        href="/me"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted no-underline hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        В профиль
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold text-ink sm:text-4xl">Редактировать профиль</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
        Имя, рассказ о себе и аватар видны на странице профиля, в списках участников и в чате.
        Email остаётся только у вас.
      </p>
      <div className="card mt-6 p-5 sm:p-7">
        <ProfileForm
          mode="edit"
          initialName={user.displayName}
          initialBio={user.bio}
          initialAvatarConfig={user.avatarConfig ?? ""}
          initialAvatarImage={user.avatarImage}
          next="/me?notice=profile-updated"
        />
      </div>
    </div>
  );
}
