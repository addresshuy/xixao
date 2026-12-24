import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { EntryForm } from "@/components/ledger/entry-form";
import { Loading } from "@/components/loading";
import { TileSheet } from "@/components/tile-sheet";
import { addDays, dayMonth, todayVN } from "@/lib/constants";
import { ENTRY_COLUMNS, findKind, kindsFor, totals, type LedgerEntry } from "@/lib/ledger";
import { formatMoneyShort, formatVND } from "@/lib/money";
import { loadStock } from "@/lib/supplies-load";
import { qtyText } from "@/lib/supply-groups";
import { deleteEntry } from "../../thu-chi/actions";
import { MonthNav, pickMonth, shiftMonth, SumCard } from "../../thu-chi/parts";
import { requireDealer } from "../guard";

type Sold = { product_id: string | null; name: string; pack: string | null; qty: number; amount: number };
const SHOW = 60;

/** Sổ thu chi của đại lý theo tháng: tiền khách đã trả, tiền nhập hàng, chi phí khác, món nào bán được bao nhiêu. Chỉ đại lý thấy. */
async function DealerLedger({ searchParams }: { searchParams: Promise<{ thang?: string; xem?: string }> }) {
  const { supabase, userId } = await requireDealer();
  const sp = await searchParams;
  const month = pickMonth(sp.thang);
  const today = todayVN();
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const entries: LedgerEntry[] = [];
  const lines: Sold[] = [];
  // Supabase trả tối đa 1.000 dòng mỗi lần; đại lý bán nhiều thì một tháng có thể hơn
  const load = async () => {
    for (let from = 0; from < 10_000; from += 1000) {
      const { data } = await supabase.from("money_entries").select(ENTRY_COLUMNS).eq("owner_id", userId).gte("spent_on", `${month}-01`).lte("spent_on", last)
        .order("spent_on", { ascending: false }).order("created_at", { ascending: false }).order("id").range(from, from + 999);
      entries.push(...((data ?? []) as unknown as LedgerEntry[]));
      if ((data?.length ?? 0) < 1000) break;
    }
  };
  const loadSold = async () => {
    for (let from = 0; from < 10_000; from += 1000) {
      const { data } = await supabase.from("shop_sale_items").select("product_id, name, pack, qty, amount, sale:shop_sales!inner(sold_on)")
        .eq("sale.owner_id", userId).is("sale.cancelled_at", null).gte("sale.sold_on", `${month}-01`).lte("sale.sold_on", last).order("id").range(from, from + 999);
      lines.push(...((data ?? []) as unknown as Sold[]));
      if ((data?.length ?? 0) < 1000) break;
    }
  };
  const [stock, { data: owing }] = await Promise.all([
    loadStock(supabase, userId),
    supabase.from("shop_sales").select("owed").eq("owner_id", userId).is("cancelled_at", null).gt("owed", 0).limit(1000),
    load(),
    loadSold(),
  ]);
  const t = totals([], entries);
  const debt = (owing ?? []).reduce((s, x) => s + Number(x.owed), 0);
  const inStock = [...stock.values()].reduce((s, x) => s + Math.max(0, x.qty) * (x.cost ?? 0), 0);
  const sold = new Map<string, Sold>();
  for (const l of lines) {
    const k = l.product_id ?? l.name, s = sold.get(k);
    if (s) {
      s.qty += Number(l.qty);
      s.amount += Number(l.amount);
    } else sold.set(k, { ...l, qty: Number(l.qty), amount: Number(l.amount) });
  }
  const best = [...sold.values()].sort((a, b) => b.amount - a.amount);
  const all = sp.xem === "het";

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Sổ thu chi</h1>
      <MonthNav month={month} base="/cua-hang/thu-chi" />
      <SumCard thu={t.thu} chi={t.chi} />
      {(debt > 0 || inStock > 0) && (
        <section className="card flex flex-col gap-2" data-testid="ledger-more">
          {inStock > 0 && <Link href="/cua-hang/kho" className="flex min-h-11 items-center justify-between gap-3 text-lg"><span className="underline decoration-stone-300 underline-offset-4">Tiền hàng còn trong kho</span><b className="shrink-0">{formatMoneyShort(inStock)}</b></Link>}
          {debt > 0 && <Link href="/cua-hang/ban?loc=thieu" className="flex min-h-11 items-center justify-between gap-3 text-lg"><span className="underline decoration-stone-300 underline-offset-4">Khách còn thiếu</span><b className="shrink-0 text-red-700">{formatMoneyShort(debt)}</b></Link>}
          <p className="text-stone-600">Tháng nhập nhiều hàng thì sổ thấy lỗ, vì tiền đang nằm trong kho.</p>
        </section>
      )}
      <Link href="/cua-hang/ban/moi" className="btn-primary"><Ico e="🧾" /> Ghi bán hàng</Link>
      <TileSheet variant="wide" icon="➕" label="Ghi khoản thu chi khác" sub="Xe chở, mặt bằng, trả người phụ, tiền bán lẻ cả ngày" title="Ghi khoản thu chi">
        <EntryForm kinds={kindsFor("dealer")} today={today} title="Chọn thu hay chi, rồi loại khoản" startDir="chi" />
      </TileSheet>

      {best.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="sold-items">
          <h2 className="text-xl font-bold">Món bán trong tháng</h2>
          <ul className="card py-1!">
            {best.slice(0, 20).map((s, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 border-b border-stone-200 py-3 last:border-0">
                <span><b className="block leading-tight">{s.name}</b><span className="text-stone-700">Bán {qtyText(s.qty, s.pack, true)}</span></span>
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
                  <b className="block leading-tight">{findKind("dealer", e.dir, e.kind)?.label ?? "Khoản khác"}</b>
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
      <p className="text-stone-600">Sổ này chỉ bạn thấy. Tiền thu chỉ tính phần khách đã trả. Xoá khoản tiền bán hàng thì đơn đó thành còn thiếu.</p>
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
