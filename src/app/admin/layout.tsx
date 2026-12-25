import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdminPage } from "@/lib/auth/current-user";
import { AdminTabs } from "@/components/admin/admin-tabs";

export const metadata: Metadata = { title: "Админка" };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdminPage();
  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Управление</p>
          <h1 className="mt-1 text-3xl font-extrabold text-ink">Админка</h1>
          <p className="mt-1 text-sm text-muted">
            Вы вошли как {admin.displayName} · {admin.email}
          </p>
        </div>
        <Link href="/" className="btn btn-outline btn-sm">
          <ArrowLeft size={15} aria-hidden="true" />
          На сайт
        </Link>
      </div>
      <div className="mt-6 border-b pb-3" style={{ borderColor: "var(--border)" }}>
        <AdminTabs />
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
