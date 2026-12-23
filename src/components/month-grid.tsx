import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { addDays, formatDateFull, todayVN } from "@/lib/constants";
import { LEVEL_SHORT, type Level } from "@/lib/gio";
import { lunarOf, lunarShort } from "@/lib/lunar";

export const shiftMonth = (ym: string, n: number) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);

/** Lịch cả tháng: ngày dương to, ngày âm nhỏ bên dưới, rằm và mùng một màu đỏ. Ngày có việc nổi lên, ngày rảnh để nhạt. Dùng cho Lịch làm và Lịch chở. */
export function MonthGrid({ base, unit, ym, active, dayOf }: { base: string; unit: string; ym: string; active: string | null; dayOf: (date: string) => { count: number; booked: boolean; level?: Level | null } }) {
  const today = todayVN();
  const first = `${ym}-01`;
  const last = addDays(`${shiftMonth(ym, 1)}-01`, -1);
  const total = Number(last.slice(8));
  // Thứ Hai đứng đầu tuần
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const a = lunarOf(first);
  const b = lunarOf(last);
  const name = (l: typeof a) => `tháng ${l.month === 1 ? "Giêng" : l.month === 12 ? "Chạp" : l.month}${l.leap ? " nhuận" : ""}`;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Link href={`${base}?thang=${shiftMonth(ym, -1)}`} aria-label="Tháng trước" className="btn-line w-14 shrink-0 px-0!"><ChevronLeft aria-hidden className="h-7 w-7" /></Link>
        <div className="text-center">
          <h1 className="text-2xl leading-tight font-extrabold text-brand">Tháng {Number(ym.slice(5))}, {ym.slice(0, 4)}</h1>
          <p className="font-semibold text-amber-900">Âm lịch: {name(a)}{a.month !== b.month || a.leap !== b.leap ? `, ${name(b)}` : ""}</p>
        </div>
        <Link href={`${base}?thang=${shiftMonth(ym, 1)}`} aria-label="Tháng sau" className="btn-line w-14 shrink-0 px-0!"><ChevronRight aria-hidden className="h-7 w-7" /></Link>
      </div>
      <div className="grid grid-cols-7 gap-1" data-testid="month">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
          <span key={d} className="text-center text-sm font-bold text-stone-600">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const date = addDays(first, i);
          const l = lunarOf(date);
          const { count, booked, level } = dayOf(date);
          const warn = date >= today && (level === "clash" || level === "tight") ? level : null;
          const big = l.day === 1 || l.day === 15;
          const tone = !count ? "border-transparent" : !booked ? "border-amber-300 bg-amber-100" : date < today ? "border-stone-300 bg-stone-200" : "border-brand bg-mint";
          return (
            <Link
              key={date}
              href={`${base}?ngay=${date}`}
              scroll={false}
              aria-label={`${formatDateFull(date)}, ${lunarShort(date)}${count ? `, ${count} ${unit}${warn ? `, ${LEVEL_SHORT[warn]!.toLowerCase()}` : ""}` : ", đang rảnh"}`}
              aria-current={date === active ? "date" : undefined}
              className={`relative flex min-h-14 flex-col items-center justify-center rounded-xl border ${tone} ${date === active ? "ring-2 ring-brand-dark" : ""}`}
            >
              {warn && <span aria-hidden className={`absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-sm leading-none font-extrabold ${warn === "clash" ? "bg-red-700 text-white" : "bg-amber-400 text-amber-950"}`}>!</span>}
              <span className={`text-lg leading-tight ${count ? "font-extrabold" : "font-normal text-stone-600"} ${date === today ? "underline decoration-2 underline-offset-4" : ""}`}>{i + 1}</span>
              <span className={`text-xs leading-tight ${big ? "font-bold text-red-700" : "text-stone-600"}`}>{l.day === 1 || i === 0 ? `${l.day}/${l.month}` : l.day}</span>
              {count > 1 && <span aria-hidden className="text-xs leading-tight font-bold whitespace-nowrap text-brand-dark">{count} việc</span>}
            </Link>
          );
        })}
      </div>
    </>
  );
}
