import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Onest } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";
import { getDb } from "@/lib/db";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/constants";
import { getTheme } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth/current-user";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";

const onest = Onest({
  subsets: ["cyrillic", "latin"],
  variable: "--font-onest",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — живые встречи и события`,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection();
  const db = getDb();
  const theme = getTheme(db);
  const user = await getCurrentUser();

  return (
    <html lang="ru" data-theme={theme} data-scroll-behavior="smooth" className={onest.variable}>
      <body>
        <div className="flex min-h-screen flex-col pb-20 lg:pb-0">
          <SiteHeader user={user} />
          <main className="flex-1">{children}</main>
          <SiteFooter />
          <MobileTabBar
            user={
              user
                ? { displayName: user.displayName || "Профиль", avatarConfig: user.avatarConfig }
                : null
            }
          />
        </div>
      </body>
    </html>
  );
}
