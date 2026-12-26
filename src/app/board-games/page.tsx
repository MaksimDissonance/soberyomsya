import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  Dices,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import { listCatalog } from "@/lib/activities/service";
import { EMPTY_ACTIVITY_FILTERS } from "@/lib/types";
import { extractUtm, withUtm } from "@/lib/utm";
import { ActivityCard } from "@/components/activity/activity-card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Настольные игры в Москве — найти компанию для настолок",
  description:
    "Соберёмся помогает найти компанию для настольных игр в Москве: выберите открытую встречу в кафе или антикафе, присоединитесь к новичкам или создайте свою игру за пару минут.",
  openGraph: {
    title: "Настольные игры в Москве — найти компанию для настолок | Соберёмся",
    description:
      "Открытые встречи для настольных игр в Москве: новичкам можно, опыт не нужен. Выбирайте встречу или собирайте свою компанию.",
    type: "website",
    locale: "ru_RU",
    siteName: "Соберёмся",
  },
};

const STEPS = [
  {
    icon: Dices,
    title: "Выберите встречу",
    text: "В афише — конкретные игры, дата, кафе или антикафе и число свободных мест. Можно прийти одному: новичкам обычно рады.",
  },
  {
    icon: Users,
    title: "Запишитесь за минуту",
    text: "Войдите, нажмите «Присоединиться» — и увидите чат участников, где можно договориться, что взять с собой.",
  },
  {
    icon: CalendarCheck2,
    title: "Приходите играть",
    text: "Встреча состоится, если набрался минимум участников. За 24 часа и за 2 часа до начала придёт напоминание.",
  },
];

const FAQ = [
  {
    q: "Я никогда не играл в настолки. Можно прийти?",
    a: "Да. В афише есть встречи для новичков: организатор объясняет правила на месте, а опытные игроки помогают разобраться. Ищите в описании слова «для новичков» или спрашивайте в чате встречи.",
  },
  {
    q: "Сколько стоит участие?",
    a: "Сам сервис «Соберёмся» бесплатный. В кафе или антикафе вы оплачиваете только то, что заказали сами. Если встреча проходит на платной площадке, организатор обычно пишет об этом в описании.",
  },
  {
    q: "Что будет, если компания не соберётся?",
    a: "У каждой встречи есть минимальное число участников. Если за 4 часа до начала минимум не набран, встреча отменяется автоматически, а всем записавшимся приходит уведомление.",
  },
  {
    q: "Это безопасно?",
    a: "Встречи проходят только в общественных местах — кафе, антикафе, библиотеках и клубах. Домашние адреса запрещены. Можно пожаловаться на встречу или пользователя и заблокировать неприятного человека. Если вам от 14 до 17 лет, расскажите родителям, куда и с кем идёте.",
  },
  {
    q: "Можно провести свою игру?",
    a: "Конечно. Создайте встречу, укажите кафе, время, число игроков и минимум для проведения. Ссылку можно сразу отправить друзьям или в свой чат — к вам присоединятся новые люди.",
  },
];

export default async function BoardGamesLandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const now = new Date();
  const catalog = listCatalog(
    getDb(),
    { ...EMPTY_ACTIVITY_FILTERS, category: "board_games", city: "Москва" },
    user?.id ?? null,
    now,
  );
  const utmInput = extractUtm(params);
  const utm =
    Object.keys(utmInput).length > 0
      ? utmInput
      : { utm_source: "landing", utm_medium: "board_games", utm_campaign: "launch" };
  const createHref = withUtm(
    "/activities/new?kind=meetup&category=board_games",
    utm,
  );
  const signupHref = withUtm(
    `/signup?next=${encodeURIComponent("/board-games")}`,
    utm,
  );
  const catalogHref = withUtm("/?category=board_games#meetings", utm);

  return (
    <div className="pb-4">
      <section className="container-page pt-5 sm:pt-8">
        <div className="hero-panel grid gap-8 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:px-12 lg:py-14">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl"
            style={{ background: "var(--accent-gradient)" }}
            aria-hidden="true"
          />
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-accent">
                <Dices size={14} aria-hidden="true" />
                Настольные игры в Москве
              </span>
              <span className="chip">
                <MapPin size={13} aria-hidden="true" />
                Встречи в кафе и антикафе
              </span>
            </div>
            <h1 className="mt-4 text-[2.2rem] font-extrabold leading-[1.05] tracking-[-0.04em] text-ink sm:text-5xl">
              Не с кем играть в настолки?{" "}
              <span style={{ color: "var(--accent)" }}>Соберёмся.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Найдите открытую встречу для новичков и опытных игроков или соберите свою компанию
              за пару минут. Без свайпов и бесконечной переписки — сразу конкретная игра, время и
              место.
            </p>
            <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap">
              <a href="#board-games-list" className="btn btn-primary btn-lg">
                Смотреть встречи
                <ArrowRight size={18} aria-hidden="true" />
              </a>
              <Link href={createHref} className="btn btn-outline btn-lg">
                <Sparkles size={17} aria-hidden="true" />
                Создать свою игру
              </Link>
            </div>
            <ul className="mt-6 space-y-2 text-sm text-muted">
              <li className="flex items-start gap-2">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                Только общественные места и понятные правила
              </li>
              <li className="flex items-start gap-2">
                <Users size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                Можно прийти одному — новичкам рады
              </li>
              <li className="flex items-start gap-2">
                <CalendarCheck2 size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                Напоминания за 24 и 2 часа, автоматическая отмена, если группа не собралась
              </li>
            </ul>
          </div>

          <div className="relative z-10">
            <div className="card p-5 sm:p-6" style={{ boxShadow: "var(--shadow-card)" }}>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-accent">
                Ближайшие игры
              </p>
              {catalog.activities.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {catalog.activities.slice(0, 3).map((activity) => (
                    <li
                      key={activity.id}
                      className="rounded-[var(--radius-control)] border p-3.5"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <Link
                        href={withUtm(`/activities/${activity.id}`, utm)}
                        className="font-bold text-ink no-underline hover:underline"
                      >
                        {activity.title}
                      </Link>
                      <p className="mt-1 text-sm text-muted">
                        {activity.city}
                        {activity.district ? `, ${activity.district}` : ""} · {activity.place}
                      </p>
                      <p className="mt-1.5 text-xs font-semibold text-accent">
                        {activity.maxParticipants !== null
                          ? `${activity.participantsCount} из ${activity.maxParticipants} идут`
                          : `Уже идут: ${activity.participantsCount}`}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4">
                  <p className="text-sm leading-relaxed text-muted">
                    Пока в Москве нет открытых игр. Станьте первым организатором — это займёт пару
                    минут.
                  </p>
                  <Link href={createHref} className="btn btn-primary btn-block mt-4">
                    Создать первую встречу
                  </Link>
                </div>
              )}
              <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                {user ? (
                  <Link href={catalogHref} className="btn btn-dark btn-block">
                    Вся афиша настолок
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link href={signupHref} className="btn btn-dark btn-block">
                      Записаться на игру
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                    <p className="hint mt-2 text-center">
                      Бесплатно. Аккаунт нужен только для записи и чата участников.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="board-games-list" className="container-page mt-12 scroll-mt-24 sm:mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Афиша</p>
            <h2 className="mt-1.5 text-3xl font-extrabold text-ink sm:text-4xl">
              Ближайшие встречи по настолкам в Москве
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Выбирайте встречу по дате, району и числу свободных мест. Если ничего не подошло —
              создайте свою: ссылку можно отправить друзьям.
            </p>
          </div>
          <Link href={createHref} className="btn btn-primary">
            <Sparkles size={17} aria-hidden="true" />
            Создать встречу
          </Link>
        </div>

        <div className="mt-6">
          {catalog.activities.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {catalog.activities.map((activity) => (
                <ActivityCard key={activity.id} activity={activity} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Dices size={23} />}
              title="Пока нет открытых игр в Москве"
              description="Самое время собрать первую компанию: выберите кафе или антикафе, время и число игроков. Новичкам можно — опыт не нужен."
              action={
                <Link href={createHref} className="btn btn-primary">
                  Создать первую встречу
                </Link>
              }
            />
          )}
        </div>
        {catalog.activities.length > 0 && (
          <p className="mt-5 text-sm text-muted">
            Хотите посмотреть все категории?{" "}
            <Link href="/#meetings" className="font-semibold text-accent no-underline hover:underline">
              Открыть общую афишу
            </Link>
            .
          </p>
        )}
      </section>

      <section className="container-page mt-14 sm:mt-20">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Как это работает</p>
        <h2 className="mt-1.5 text-3xl font-extrabold text-ink sm:text-4xl">Три шага до игры</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <article key={step.title} className="card p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent-soft-ink">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                    Шаг {index + 1}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-extrabold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="container-page mt-14 sm:mt-20">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="card p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">
              Организаторам
            </p>
            <h2 className="mt-1.5 text-2xl font-extrabold text-ink sm:text-3xl">
              Проводите игры? Соберите компанию на «Соберёмся»
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Создайте встречу за пару минут, получите ссылку для своего чата или сообщества и
              встречайте новых игроков. Отметить явку можно после игры, а статистика появится в
              профиле. Проверенным организаторам — бейдж в профиле и на встречах.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={createHref} className="btn btn-primary">
                <Sparkles size={17} aria-hidden="true" />
                Создать встречу
              </Link>
              <Link href={withUtm("/legal/rules", utm)} className="btn btn-outline">
                Правила встреч
              </Link>
            </div>
          </div>

          <div className="card p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-ink">Частые вопросы</h2>
            <div className="mt-3 divide-y" style={{ borderColor: "var(--border)" }}>
              {FAQ.map((item) => (
                <details key={item.q} className="group py-3">
                  <summary className="cursor-pointer list-none text-sm font-bold text-ink marker:content-none">
                    {item.q}
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
