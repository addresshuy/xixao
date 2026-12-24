/** Khung trang hiện ngay khi chạm, trong lúc chờ dữ liệu. */
export function Loading() {
  return (
    <div aria-busy="true" className="flex flex-1 flex-col gap-4 pt-2 motion-safe:animate-pulse">
      <span className="sr-only">Đang tải...</span>
      <div aria-hidden className="h-9 w-2/3 rounded-xl bg-stone-200" />
      <div aria-hidden className="h-14 rounded-2xl bg-stone-100" />
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-4">
          <div className="h-6 w-1/2 rounded-lg bg-stone-200" />
          <div className="h-5 w-full rounded-lg bg-stone-100" />
          <div className="h-5 w-3/4 rounded-lg bg-stone-100" />
        </div>
      ))}
    </div>
  );
}
