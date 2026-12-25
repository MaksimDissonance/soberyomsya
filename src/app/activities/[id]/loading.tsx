export default function ActivityLoading() {
  return (
    <div className="container-page pb-28 pt-6 sm:pt-8" role="status" aria-label="Загрузка страницы активности">
      <span className="sr-only">Загружаем встречу или событие…</span>
      <div className="skeleton h-5 w-24" aria-hidden="true" />
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start" aria-hidden="true">
        <div className="space-y-6">
          <div>
            <div className="flex gap-2">
              <div className="skeleton h-8 w-36 rounded-full" />
              <div className="skeleton h-8 w-24 rounded-full" />
            </div>
            <div className="skeleton mt-5 h-12 w-[88%]" />
            <div className="skeleton mt-2 h-12 w-[55%]" />
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="skeleton h-12 w-full" />
              <div className="skeleton h-12 w-full" />
            </div>
            <div className="skeleton mt-5 h-10 w-64 rounded-full" />
          </div>
          <div className="card space-y-3 p-6">
            <div className="skeleton h-6 w-40" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-[92%]" />
            <div className="skeleton h-4 w-[70%]" />
          </div>
          <div className="card space-y-4 p-6">
            <div className="skeleton h-6 w-36" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="skeleton h-14 w-full" />
              <div className="skeleton h-14 w-full" />
              <div className="skeleton h-14 w-full" />
            </div>
          </div>
          <div className="card space-y-4 p-6">
            <div className="skeleton h-6 w-44" />
            <div className="skeleton h-24 w-full" />
            <div className="skeleton h-12 w-full" />
          </div>
        </div>
        <div className="card space-y-4 p-6">
          <div className="skeleton h-6 w-32" />
          <div className="skeleton h-9 w-44" />
          <div className="skeleton h-12 w-full rounded-full" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}
