import Link from "next/link";
import { dayMonth, weekdayVN } from "@/lib/constants";
import { LEVEL_SHORT, type Level } from "@/lib/gio";
import { lunarShort } from "@/lib/lunar";

/**
 * Ba nút ngày trượt ngang: Ngày mai, Ngày mốt, Bữa kia. Mỗi nút có thứ, ngày dương, ngày âm, có mấy việc (hay chuyến).
 * Ngày có việc nền xanh, chữ đậm; ngày đang rảnh nhạt hơn. `level`: ngày có từ 2 việc mà trùng giờ, sát giờ thì ghi thêm.
 */
export function DayButtons({ days, active, base = "/lich-lam", unit = "việc" }: { days: { label: string; date: string; count: number; level?: Level | null }[]; active: string; base?: string; unit?: string }) {
  return (
    <nav aria-label="Chọn ngày" className="-mx-5 flex snap-x gap-2.5 scroll-px-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" data-testid="day-buttons">
      {days.map((d) => {
        const on = d.date === active;
        const busy = d.count > 0;
        const warn = d.level ? LEVEL_SHORT[d.level] : null;
        const box = busy ? (on ? "border-brand bg-brand text-white" : "border-brand bg-mint text-stone-900") : on ? "border-brand bg-white text-stone-700" : "border-stone-200 bg-transparent text-stone-600";
        return (
          <Link
            key={d.date}
            href={`${base}?ngay=${d.date}`}
            scroll={false}
            aria-current={on ? "date" : undefined}
            data-busy={busy}
            className={`flex w-34 shrink-0 snap-start flex-col items-center gap-0.5 rounded-3xl border px-2 py-3 text-center ${box}`}
          >
            <span className={`text-lg leading-tight ${busy || on ? "font-bold" : "font-medium"}`}>{d.label}</span>
            <span className="text-sm leading-tight">{weekdayVN(d.date)}</span>
            <span className={`text-3xl leading-tight ${busy ? "font-extrabold" : "font-semibold"}`}>{dayMonth(d.date)}</span>
            <span className={`leading-tight ${busy ? `font-semibold ${on ? "" : "text-amber-900"}` : ""}`}>{lunarShort(d.date)}</span>
            {busy ? (
              <span className={`mt-1.5 rounded-xl px-2.5 py-1 text-base leading-tight font-bold ${on ? "bg-white text-brand-dark" : "bg-brand text-white"}`}>
                {d.count} {unit}
              </span>
            ) : (
              <span className="mt-1.5 py-1 text-sm leading-tight">Đang rảnh</span>
            )}
            {warn && <span className={`mt-1 rounded-xl px-2 py-0.5 text-sm leading-tight font-bold ${d.level === "clash" ? "bg-red-700 text-white" : "bg-amber-200 text-amber-950"}`}>{warn}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
