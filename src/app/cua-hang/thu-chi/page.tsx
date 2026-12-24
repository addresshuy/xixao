import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { EntryForm } from "@/components/ledger/entry-form";
import { Loading } from "@/components/loading";
import { TileSheet } from "@/components/tile-sheet";
import { addDays, dayMonth, todayVN } from "@/lib/constants";
import { ENTRY_COLUMNS, findKind, kindsFor, totals, type LedgerEntry } from "@/lib/ledger";
import { formatVND } from "@/lib/money";
import { loadSupplies } from "@/lib/supplies-load";
import { deleteEntry } from "../../thu-chi/actions";
import { MonthNav, pickMonth, shiftMonth, SumCard } from "../../thu-chi/parts";
import { requireDealer } from "../guard";
import { SaleForm } from "./sale-form";

type Entry = LedgerEntry & { qty: number | null };
const num = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");
const SHOW = 60;

/** Sổ thu chi của đại lý theo tháng: bán món nào được bao nhiêu, nhập hàng và chi phí khác. Chỉ đại lý thấy. */
async function DealerLedger({ searchParams }: { searchParams: Promise<{ thang?: string; xem?: string }> }) {
  const { supabase, userId } = await requireDealer();
  const sp = await searchParams;
  const month = pickMonth(sp.thang);
  const today = todayVN();
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const entries: Entry[] = [];
  // Supabase trả tối đa 1.000 dòng mỗi lần; đại lý bán nhiều thì một tháng có thể hơn
  const load = async () => {
    for (let from = 0; from < 10_000; from += 1000) {
      const { data } = await supabase.from("money_entries").select(`${ENTRY_COLUMNS}, qty`).eq("owner_id", userId).gte("spent_on", `${month}-01`).lte("spent_on", last)
        .order("spent_on", { ascending: false }).order("created_at", { ascending: false }).order("id").range(from, from + 999);
      entries.push(...((data ?? []) as unknown as Entry[]));
      if ((data?.length ?? 0) < 1000) break;
    }
  };
  const [products] = await Promise.all([loadSupplies(supabase, [userId]), load()]);
  const t = totals([], entries);
  const nameOf = new Map(products.map((p) => [p.id, [p.name, p.pack?.toLowerCase()].filter(Boolean).join(", ")]));
  const sold = new Map<string, { name: string; qty: number; amount: number }>();
  for (const e of entries) {
    if (e.kind !== "ban_hang" || !e.ref) continue;
    const s = sold.get(e.ref) ?? { name: nameOf.get(e.ref) ?? e.note ?? "Món đã xoá", qty: 0, amount: 0 };
    s.qty += Number(e.qty ?? 0);
    s.amount += Number(e.amount);
    sold.set(e.ref, s);
  }
  const best = [...sold.values()].sort((a, b) => b.amount - a.amount);
  const all = sp.xem === "het";

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Sổ thu chi</h1>
      <MonthNav month={month} base="/cua-hang/thu-chi" />
      <SumCard thu={t.thu} chi={t.chi} />
      {products.length > 0 && (
        <TileSheet variant="wide" icon="🏪" label="Ghi bán hàng" sub="Chọn món, gõ số lượng, app tính tiền" tone="bg-mint" title="Bán món nào?">
          <SaleForm items={products.map(({ id, name, pack, price }) => ({ id, name, pack, price }))} today={today} />
        </TileSheet>
      )}
      <TileSheet variant="wide" icon="➕" label="Ghi khoản thu chi khác" sub="Nhập hàng, xe chở, mặt bằng, tiền bán cả ngày" title="Ghi khoản thu chi">
        <EntryForm kinds={kindsFor("dealer")} today={today} title="Chọn thu hay chi, rồi loại khoản" startDir="chi" />
      </TileSheet>

      {best.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="sold-items">
          <h2 className="text-xl font-bold">Món bán trong tháng</h2>
          <ul className="card py-1!">
            {best.slice(0, 20).map((s, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 border-b border-stone-200 py-3 last:border-0">
                <span><b className="block leading-tight">{s.name}</b><span className="text-stone-700">Bán {num(s.qty)}</span></span>
                <b className="shrink-0 text-lg text-brand-dark">{formatVND(s.amount)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Từng khoản</h2>
        {entries.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Tháng này chưa ghi khoản nào.</p>}
        {entries.length > 0 && (
          <ul className="card py-1!" data-testid="ledger-entries">
            {entries.slice(0, all ? undefined : SHOW).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 border-b border-stone-200 py-2 last:border-0">
                <span className="min-w-0">
                  <b className="block leading-tight">{findKind("dealer", e.dir, e.kind)?.label ?? "Khoản khác"}{e.qty ? ` (${num(Number(e.qty))})` : ""}</b>
                  <span className="text-stone-700">{[dayMonth(e.spent_on), e.note].filter(Boolean).join(", ")}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <b className={e.dir === "thu" ? "text-brand-dark" : "text-red-700"}>{e.dir === "thu" ? "+" : "−"} {formatVND(Number(e.amount))}</b>
                  <form action={deleteEntry}>
                    <input type="hidden" name="id" value={e.id} />
                    <button className="min-h-11 pl-4 text-red-700 underline" aria-label={`Xoá khoản ${formatVND(Number(e.amount))}`}>Xoá</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
        {!all && entries.length > SHOW && <Link href={`/cua-hang/thu-chi?thang=${month}&xem=het`} scroll={false} className="btn-line">Xem hết {entries.length} khoản</Link>}
      </section>
      <p className="text-stone-600">Sổ này chỉ bạn thấy. Khách mua thiếu thì khi nào nhận tiền hãy ghi, để số còn lời đúng với tiền trong tay.</p>
    </div>
  );
}

export default function DealerLedgerPage({ searchParams }: PageProps<"/cua-hang/thu-chi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <DealerLedger searchParams={searchParams as Promise<{ thang?: string; xem?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
