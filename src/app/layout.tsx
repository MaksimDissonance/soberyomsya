import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { Onest } from "next/font/google";
import { cookies } from "next/headers";
import { connection } from "next/server";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_NAME, THEME_COOKIE, resolveTheme } from "@/lib/constants";
import { isValidYmCounterId } from "@/lib/analytics";
import { YandexMetrika } from "@/components/analytics/yandex-metrika";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { countUnreadNotifications } from "@/lib/notifications/service";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f8fa",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection();
  const cookieStore = await cookies();
  const theme = resolveTheme(cookieStore.get(THEME_COOKIE)?.value);
  const user = await getCurrentUser();
  const unreadNotifications = user ? countUnreadNotifications(getDb(), user.id) : 0;
  const ymCounterId = process.env.YM_COUNTER_ID?.trim() ?? "";

  return (
    <html lang="ru" data-theme={theme} data-scroll-behavior="smooth" className={onest.variable}>
      <body>
        {isValidYmCounterId(ymCounterId) && (
          <>
            <Suspense fallback={null}>
              <YandexMetrika counterId={ymCounterId} />
            </Suspense>
            <noscript>
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://mc.yandex.ru/watch/${ymCounterId}`}
                  style={{ position: "absolute", left: "-9999px" }}
                  alt=""
                />
              </div>
            </noscript>
          </>
        )}
        <div className="flex min-h-screen flex-col pb-20 lg:pb-0">
          <SiteHeader user={user} unreadNotifications={unreadNotifications} />
          <main className="flex-1">{children}</main>
          <SiteFooter />
          <MobileTabBar
            user={
              user
                ? {
                    displayName: user.displayName || "Профиль",
                    avatarConfig: user.avatarConfig,
                    avatarImage: user.avatarImage,
                  }
                : null
            }
          />
        </div>
      </body>
    </html>
  );
}
