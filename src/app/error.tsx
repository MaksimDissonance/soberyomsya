"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Ошибка страницы:", error);
  }, [error]);

  return (
    <div className="container-narrow py-16 sm:py-24">
      <div className="card mx-auto max-w-xl p-7 text-center sm:p-10">
        <span
          className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full"
          style={{ background: "var(--danger-bg)", color: "var(--danger)" }}
          aria-hidden="true"
        >
          <AlertTriangle size={26} />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold text-ink">Что-то пошло не так</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base">
          Не удалось загрузить страницу. Данные не потеряны — попробуйте обновить ещё раз. Если
          ошибка повторится, вернитесь чуть позже.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            <RotateCcw size={17} aria-hidden="true" />
            Попробовать снова
          </button>
          <Link href="/" className="btn btn-outline">
            На главную
          </Link>
        </div>
      </div>
    </div>
  );
}
