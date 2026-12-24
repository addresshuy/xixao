import { Ico } from "@/components/ico";
import Link from "next/link";
import { loadLedger } from "@/lib/ledger-load";
import { formatMoneyShort } from "@/lib/money";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Ô "Thu chi" tháng này (người làm thuê, đội máy, thương lái): Lời / Lỗ, chạm mở Sổ thu chi. */
export async function Ledger({ supabase, userId, role, variant = "chip" }: { supabase: Supabase; userId: string; role: string; variant?: "chip" | "wide" }) {
  const d = await loadLedger(supabase, userId, role);
  const t = d.totals;
  const empty = t.thu === 0 && t.chi === 0;
  const m = Number(d.month.slice(5));
  const value = empty ? null : `${t.loi < 0 ? "Lỗ" : "Lời"} ${formatMoneyShort(Math.abs(t.loi))}`;
  if (variant === "chip")
    return (
      <Link href="/thu-chi" className="chip" aria-label={`Thu chi${value ? `: ${value}` : ""}`}>
        <span className="chip-icon" aria-hidden>
          {t.loi < 0 ? <Ico e="📉" /> : <Ico e="💰" />}
        </span>
        <span className="max-w-56 truncate whitespace-nowrap">
          {value ? <b className="font-extrabold">{value}</b> : "Thu chi"}
          {value && <span className="ml-1 font-medium text-stone-600">tháng {m}</span>}
        </span>
      </Link>
    );
  return (
    <Link href="/thu-chi" className={`flex w-full items-center gap-3 rounded-2xl p-4 shadow-sm ring-1 ring-black/5 active:scale-[.98] ${t.loi < 0 ? "bg-red-50" : "bg-amber-50"}`}>
      <span className="text-3xl leading-none" aria-hidden>
        {t.loi < 0 ? <Ico e="📉" /> : <Ico e="💰" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-stone-700">Thu chi tháng {m}</span>
        {value && <span className="block text-2xl font-extrabold leading-tight">{value}</span>}
        <span className="block text-stone-600">{empty ? "Chạm để xem, ghi khoản thu, khoản chi" : `Thu ${formatMoneyShort(t.thu)}, chi ${formatMoneyShort(t.chi)}`}</span>
      </span>
      <span aria-hidden className="text-2xl text-stone-400">
        ›
      </span>
    </Link>
  );
}
