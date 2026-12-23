import Link from "next/link";
import { dayMonth, weekdayVN } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";

/** Ba nút ngày trượt ngang: Ngày mai, Ngày mốt, Bữa kia. Mỗi nút có thứ, ngày dương, ngày âm, có mấy việc (hay chuyến). */
export function DayButtons({ days, active, base = "/lich-lam", unit = "việc" }: { days: { label: string; date: string; count: number }[]; active: string; base?: string; unit?: string }) {
  return (
    <nav aria-label="Chọn ngày" className="-mx-5 flex snap-x gap-2.5 scroll-px-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" data-testid="day-buttons">
      {days.map((d) => {
        const on = d.date === active;
        return (
          <Link
            key={d.date}
            href={`${base}?ngay=${d.date}`}
            scroll={false}
            aria-current={on ? "date" : undefined}
            className={`flex w-34 shrink-0 snap-start flex-col items-center gap-0.5 rounded-3xl border px-2 py-3 text-center ${on ? "border-brand bg-brand text-white" : "border-stone-300 bg-white"}`}
          >
            <b className="text-lg leading-tight">{d.label}</b>
            <span className="text-sm leading-tight">{weekdayVN(d.date)}</span>
            <b className="text-3xl leading-tight font-extrabold">{dayMonth(d.date)}</b>
            <span className={`leading-tight font-semibold ${on ? "" : "text-amber-900"}`}>{lunarShort(d.date)}</span>
            <span className={`mt-1.5 rounded-xl px-2.5 py-1 text-sm leading-tight font-bold ${d.count ? (on ? "bg-white text-brand-dark" : "bg-mint text-brand-dark") : on ? "bg-white text-stone-700" : "bg-stone-100 text-stone-600"}`}>
              {d.count ? `${d.count} ${unit}` : "Trống"}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
