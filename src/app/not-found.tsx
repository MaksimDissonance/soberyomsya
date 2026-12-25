import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container-narrow py-16 sm:py-24">
      <div className="card mx-auto max-w-xl p-7 text-center sm:p-10">
        <span
          className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full"
          style={{ background: "var(--accent-soft)", color: "var(--accent-soft-ink)" }}
          aria-hidden="true"
        >
          <Compass size={26} />
        </span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-accent">Ошибка 404</p>
        <h1 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">Такой страницы нет</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base">
          Возможно, встреча уже прошла, была отменена или ссылка немного изменилась. Загляните в
          афишу — там наверняка есть что-то живое.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/#meetings" className="btn btn-primary">
            <Compass size={17} aria-hidden="true" />
            Смотреть афишу
          </Link>
          <Link href="/" className="btn btn-outline">
            <Home size={17} aria-hidden="true" />
            На главную
          </Link>
        </div>
      </div>
    </div>
  );
}
