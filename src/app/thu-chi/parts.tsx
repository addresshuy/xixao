import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { todayVN } from "@/lib/constants";
import { formatMoneyShort } from "@/lib/money";

export const shiftMonth = (month: string, by: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1)).toISOString().slice(0, 7);

/** Tháng đang xem từ ?thang=, không cho xem tháng tương lai. */
export function pickMonth(raw: string | undefined) {
  const now = todayVN().slice(0, 7);
  return raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) && raw <= now ? raw : now;
}

/** Nút lùi, tới từng tháng. */
export function MonthNav({ month, base }: { month: string; base: string }) {
  const isNow = month === todayVN().slice(0, 7);
  const cls = "inline-flex min-h-12 items-center gap-1 rounded-2xl bg-stone-100 px-3 font-semibold whitespace-nowrap";
  return (
    <nav aria-label="Chọn tháng" className="flex flex-wrap items-center gap-3">
      <Link href={`${base}?thang=${shiftMonth(month, -1)}`} className={cls}>
        <ChevronLeft aria-hidden className="h-6 w-6" /> Tháng {Number(shiftMonth(month, -1).slice(5))}
      </Link>
      <b className="text-xl whitespace-nowrap">
        Tháng {Number(month.slice(5))}/{month.slice(0, 4)}
      </b>
      {!isNow && (
        <Link href={`${base}?thang=${shiftMonth(month, 1)}`} className={cls}>
          Tháng {Number(shiftMonth(month, 1).slice(5))} <ChevronRight aria-hidden className="h-6 w-6" />
        </Link>
      )}
    </nav>
  );
}

/** Ô tổng: thu, chi, còn lời hay lỗ. */
export function SumCard({ thu, chi }: { thu: number; chi: number }) {
  const loi = thu - chi;
  return (
    <section className="card" data-testid="ledger-sum">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-mint p-3">
          <p className="text-stone-700">Thu</p>
          <p className="text-xl font-extrabold text-brand-dark">{formatMoneyShort(thu)}</p>
        </div>
        <div className="rounded-2xl bg-red-50 p-3">
          <p className="text-stone-700">Chi</p>
          <p className="text-xl font-extrabold text-red-700">{formatMoneyShort(chi)}</p>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-semibold">{loi < 0 ? "Đang lỗ" : "Còn lời"}</span>
        <b className={`text-3xl font-extrabold ${loi < 0 ? "text-red-700" : "text-brand-dark"}`}>{formatMoneyShort(Math.abs(loi))}</b>
      </p>
    </section>
  );
}
