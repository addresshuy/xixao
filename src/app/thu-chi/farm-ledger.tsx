import { ArrowLeft, ChevronRight, Wallet } from "lucide-react";
import Link from "next/link";
import { CropThumb } from "@/components/crop-thumb";
import { EntryForm } from "@/components/ledger/entry-form";
import { TileSheet } from "@/components/tile-sheet";
import { todayVN } from "@/lib/constants";
import { GENERAL, loadFarmLedger, type FarmCrop } from "@/lib/farm-ledger";
import { kindsFor } from "@/lib/ledger";
import { formatMoneyShort } from "@/lib/money";
import type { createClient } from "@/lib/supabase/server";
import { MonthNav, SumCard } from "./parts";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Sổ thu chi của chủ ruộng: tổng tháng, rồi từng nông sản. Chạm nông sản để xem thu, chi của riêng nó. */
export async function FarmLedgerPage({ supabase, userId, month }: { supabase: Supabase; userId: string; month: string }) {
  const d = await loadFarmLedger(supabase, userId, month);
  const today = todayVN();
  const q = month === today.slice(0, 7) ? "" : `?thang=${month}`;
  const row = (c: FarmCrop) => {
    const loi = c.thu - c.chi;
    return (
      <li key={c.key} className="border-b border-stone-200 last:border-0" data-testid="crop-row">
        <Link href={`/thu-chi/${encodeURIComponent(c.key)}${q}`} className="flex items-center gap-3 py-3">
          <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint text-brand-dark">
            {c.key === GENERAL ? <Wallet aria-hidden className="h-8 w-8" /> : <CropThumb k={c.key} icon={c.icon} size="h-13 w-13" />}
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-lg leading-tight">{c.label}</b>
            {c.thu > 0 && <b className={`block text-xl leading-tight font-extrabold ${loi < 0 ? "text-red-700" : "text-brand-dark"}`}>{loi < 0 ? "Lỗ" : "Lời"} {formatMoneyShort(Math.abs(loi))}</b>}
            <span className="block leading-tight text-stone-600">
              {c.thu > 0
                ? `Thu ${formatMoneyShort(c.thu)}, chi ${formatMoneyShort(c.chi)}`
                : c.chi > 0
                  ? `${c.key === GENERAL ? "Chi" : "Chưa bán, đã chi"} ${formatMoneyShort(c.chi)}`
                  : c.key === GENERAL
                    ? "Xăng, đồ nghề, khoản không thuộc cây nào"
                    : "Tháng này chưa ghi gì"}
            </span>
          </span>
          <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
        </Link>
      </li>
    );
  };
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-toi" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Ruộng của tôi</Link>
      <h1 className="text-3xl font-extrabold text-brand">Sổ thu chi</h1>
      <MonthNav month={month} base="/thu-chi" />
      <SumCard thu={d.thu} chi={d.chi} />
      <TileSheet variant="main" icon="➕" label="Ghi một khoản" title="Ghi một khoản">
        <EntryForm kinds={kindsFor("farmer")} today={today} title="Tiền thu hay tiền chi?" crops={d.crops.map((c) => ({ value: c.key, label: c.label }))} />
      </TileSheet>
      <h2 className="text-xl font-bold">Từng nông sản</h2>
      <ul className="card py-1!">
        {d.crops.map(row)}
        {row(d.general)}
      </ul>
      {d.family > 0 && <p className="text-stone-600">Công nhà tự làm {formatMoneyShort(d.family)} không tính vào tiền chi.</p>}
    </div>
  );
}
