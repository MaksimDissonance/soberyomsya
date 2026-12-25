export default function HomeLoading() {
  return (
    <div className="container-page py-6" role="status" aria-label="Загрузка афиши">
      <span className="sr-only">Загружаем афишу…</span>
      <div className="hero-panel p-6 sm:p-10 lg:p-14" aria-hidden="true">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <div className="skeleton h-7 w-56 rounded-full" />
            <div className="skeleton mt-5 h-16 w-[85%] sm:h-20" />
            <div className="skeleton mt-4 h-5 w-[70%]" />
            <div className="skeleton mt-2 h-5 w-[55%]" />
            <div className="mt-7 flex flex-wrap gap-3">
              <div className="skeleton h-12 w-56 rounded-full" />
              <div className="skeleton h-12 w-40 rounded-full" />
            </div>
          </div>
          <div className="mx-auto w-full max-w-[380px]">
            <div className="skeleton h-[290px] w-full rounded-[28px]" />
          </div>
        </div>
      </div>

      <div className="mt-12" aria-hidden="true">
        <div className="skeleton h-4 w-24" />
        <div className="skeleton mt-3 h-10 w-[min(100%,420px)]" />
        <div className="skeleton mt-3 h-5 w-[min(100%,560px)]" />
        <div className="card mt-6 space-y-4 p-5">
          <div className="flex gap-2">
            <div className="skeleton h-9 w-20 rounded-full" />
            <div className="skeleton h-9 w-28 rounded-full" />
            <div className="skeleton h-9 w-24 rounded-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="skeleton h-8 w-32 rounded-full" />
            <div className="skeleton h-8 w-36 rounded-full" />
            <div className="skeleton h-8 w-24 rounded-full" />
            <div className="skeleton h-8 w-28 rounded-full" />
          </div>
          <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-[1fr_1fr_auto]">
            <div className="skeleton h-11 w-full" />
            <div className="skeleton h-11 w-full" />
            <div className="skeleton h-11 w-28 rounded-full" />
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="card space-y-3 p-5">
              <div className="skeleton h-7 w-40 rounded-full" />
              <div className="skeleton h-4 w-20" />
              <div className="skeleton h-7 w-[85%]" />
              <div className="skeleton h-4 w-44" />
              <div className="skeleton h-4 w-36" />
              <div className="skeleton mt-4 h-2 w-full" />
              <div className="flex items-center justify-between">
                <div className="skeleton h-7 w-28 rounded-full" />
                <div className="skeleton h-6 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
