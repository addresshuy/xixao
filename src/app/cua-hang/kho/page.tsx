import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { SupplyThumb } from "@/components/supply-thumb";
import { TileSheet } from "@/components/tile-sheet";
import { formatDateVN, lowerFirst, todayVN } from "@/lib/constants";
import { formatMoneyShort, formatVND } from "@/lib/money";
import { norm } from "@/lib/pests";
import { groupLabel, num2, packKg, qtyText } from "@/lib/supply-groups";
import { supplyKind, type Stock, type Supply } from "@/lib/supplies";
import { loadStock, loadSupplies } from "@/lib/supplies-load";
import { undoReceive } from "../actions";
import { requireDealer } from "../guard";
import { StockForm } from "./stock-form";

type Moves = { nhap: number; ban: number; kiem: number };
type Item = { p: Supply; s: Stock; m: Moves };
type Query = { nam?: string; nhom?: string; q?: string; xem?: string };
const PAGE = 30;
/** Còn dưới 1/5 lần nhập gần nhất thì nhắc nhập thêm. */
const low = (s: Stock) => s.qty <= 0 || (s.last_qty != null && s.qty <= s.last_qty / 5);

/** Cộng nhiều món: có ký hết thì tính ra tấn, không thì đếm bao, chai. */
function sum(items: Item[], pick: (i: Item) => number) {
  const kg = items.every((i) => packKg(i.p.pack));
  const n = items.reduce((t, i) => t + pick(i) * (kg ? packKg(i.p.pack)! : 1), 0);
  return kg ? (Math.abs(n) >= 1000 ? `${num2(n / 1000)} tấn` : `${num2(n)} ký`) : num2(n);
}

function Three({ a, b, c }: { a: string; b: string; c: string }) {
  return (
    <dl className="grid grid-cols-3 gap-2 text-center">
      {[["Nhập", a], ["Bán", b], ["Còn", c]].map(([k, v]) => (
        <div key={k} className={`rounded-2xl px-1 py-2 ${k === "Còn" ? "bg-mint text-brand-dark" : "bg-stone-50"}`}><dt className="text-stone-700">{k}</dt><dd className="text-lg leading-tight font-bold">{v}</dd></div>
      ))}
    </dl>
  );
}

/** Kho hàng: năm nay nhập bao nhiêu, bán bao nhiêu, còn bao nhiêu, theo nhóm và từng món. */
async function Warehouse({ searchParams }: { searchParams: Promise<Query> }) {
  const { supabase, userId } = await requireDealer();
  const sp = await searchParams;
  const thisYear = Number(todayVN().slice(0, 4));
  const year = sp.nam === String(thisYear - 1) ? thisYear - 1 : thisYear;
  const [products, stock, { data: report }, { data: batches }] = await Promise.all([
    loadSupplies(supabase, [userId]),
    loadStock(supabase, userId),
    supabase.rpc("stock_report", { p_from: `${year}-01-01`, p_to: `${year}-12-31` }),
    supabase.from("stock_batches").select("id, on_date, note, lines, spend").eq("owner_id", userId).order("created_at", { ascending: false }).limit(10),
  ]);
  const moves = (report ?? {}) as Record<string, Moves>;
  const items: Item[] = products.flatMap((p) => {
    const s = stock.get(p.id);
    return s ? [{ p, s, m: moves[p.id] ?? { nhap: 0, ban: 0, kiem: 0 } }] : [];
  });
  const untracked = products.filter((p) => !stock.has(p.id));
  const value = items.reduce((t, i) => t + Math.max(0, i.s.qty) * (i.s.cost ?? 0), 0);
  const noCost = items.filter((i) => i.s.cost == null && i.s.qty > 0).length;
  const keyOf = (p: Supply) => `${p.kind}-${p.grp ?? ""}`;
  const groups = new Map<string, Item[]>();
  for (const i of items) groups.set(keyOf(i.p), [...(groups.get(keyOf(i.p)) ?? []), i]);
  const nameOf = (p: Supply) => {
    const g = groupLabel(p.kind, p.grp), k = supplyKind(p.kind)!;
    if (!g) return k.label;
    return p.grp === "khac" ? `${k.label} khác` : `${k.short} ${/^\p{Lu}{2}/u.test(g) ? g : lowerFirst(g)}`;
  };
  const active = sp.nhom && groups.has(sp.nhom) ? sp.nhom : null;
  const q = (sp.q ?? "").trim().slice(0, 40);
  const shown = items.filter((i) => (!active || keyOf(i.p) === active) && (!q || norm(`${i.p.name} ${i.p.code ?? ""}`).includes(norm(q)))).sort((a, b) => Number(low(b.s)) - Number(low(a.s)));
  const waiting = active ? [] : untracked.filter((p) => !q || norm(`${p.name} ${p.code ?? ""}`).includes(norm(q)));
  const pages = Math.max(1, Math.min(34, Number.parseInt(sp.xem ?? "1", 10) || 1));
  const href = (o: Query) => {
    const s = new URLSearchParams(Object.entries({ nam: year === thisYear ? "" : String(year), nhom: active ?? "", q, ...o }).filter(([, v]) => v) as [string, string][]);
    return `/cua-hang/kho${s.size ? `?${s}` : ""}`;
  };
  const lows = items.filter((i) => low(i.s)).length;

  return (
    <>
      {items.length > 0 && (
        <section className="card flex flex-col gap-1" data-testid="stock-value">
          <p className="text-stone-700">Tiền hàng đang nằm trong kho</p>
          <p className="text-3xl font-extrabold text-brand-dark">{formatMoneyShort(value)}</p>
          <p className="text-stone-600">Tính theo giá nhập gần nhất.{noCost > 0 ? ` ${noCost} món chưa ghi giá nhập nên chưa tính.` : ""}</p>
          {lows > 0 && <p className="font-semibold text-amber-800">{lows} món sắp hết, nên nhập thêm.</p>}
        </section>
      )}
      {untracked.length > 0 && (
        <p className="rounded-2xl bg-amber-50 p-4 text-amber-950">
          <b className="block text-lg">{untracked.length} món chưa ghi số trong kho</b>
          Tải bảng hàng về, điền số đang có vào cột Đếm lại kho rồi gửi lên. <Link href="/cua-hang/bang-hang" className="font-semibold underline">Mở bảng Excel</Link>
        </p>
      )}
      {items.length > 0 && (
        <>
          <nav className="flex gap-2" aria-label="Chọn năm">
            {[thisYear, thisYear - 1].map((y) => <Link key={y} href={href({ nam: y === thisYear ? "" : String(y) })} scroll={false} aria-current={year === y ? "true" : undefined} className={`chip px-4! ${year === y ? "bg-brand! text-white!" : ""}`}>Năm {y}</Link>)}
          </nav>
          <section className="flex flex-col gap-3" aria-label="Theo nhóm">
            {[...groups].sort((a, b) => a[0].localeCompare(b[0])).filter(([k]) => !active || k === active).map(([k, g]) => (
              <Link key={k} href={href({ nhom: active === k ? "" : k })} scroll={false} className="card flex flex-col gap-2" data-testid="stock-group">
                <span className="flex items-baseline justify-between gap-2"><b className="text-lg">{nameOf(g[0].p)}</b><span className="text-stone-700">{active === k ? "Xem hết nhóm" : `${g.length} món`}</span></span>
                <Three a={sum(g, (i) => i.m.nhap)} b={sum(g, (i) => i.m.ban)} c={sum(g, (i) => i.s.qty)} />
              </Link>
            ))}
          </section>
        </>
      )}
      {products.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">Từng món</h2>
          {products.length > 10 && (
            <form action="/cua-hang/kho" className="flex gap-2" role="search">
              {year !== thisYear && <input type="hidden" name="nam" value={year} />}
              <input name="q" defaultValue={q} className="input flex-1" placeholder="Tìm tên hoặc mã hàng" aria-label="Tìm món" />
              <button className="btn-soft shrink-0">Tìm</button>
            </form>
          )}
          {shown.slice(0, pages * PAGE).map(({ p, s, m }) => (
            <article key={p.id} className="card flex flex-col gap-3" data-testid="stock-item">
              <div className="flex items-center gap-3">
                <SupplyThumb p={p} size="h-14 w-14" icon="text-2xl" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg leading-tight font-bold">{p.name}</h3>
                  <p className="text-stone-700">{p.pack}</p>
                </div>
                {low(s) && <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">{s.qty <= 0 ? "Hết" : "Sắp hết"}</span>}
              </div>
              <Three a={qtyText(m.nhap, p.pack, true)} b={qtyText(m.ban, p.pack, true)} c={qtyText(s.qty, p.pack, true)} />
              {s.qty < 0 && <p className="font-semibold text-red-700">Bán nhiều hơn số đã nhập. Bạn đếm lại kho nhé.</p>}
              {m.kiem !== 0 && <p className="text-stone-700">Số ghi lúc đếm kho: {m.kiem > 0 ? "thêm" : "bớt"} {qtyText(Math.abs(m.kiem), p.pack)}</p>}
              <TileSheet variant="button" icon="📦" label="Nhập thêm, đếm lại" title="Kho hàng">
                <StockForm id={p.id} name={p.name} pack={p.pack} have={s.qty} cost={s.cost} />
              </TileSheet>
            </article>
          ))}
          {waiting.slice(0, 10).map((p) => (
            <article key={p.id} className="card flex flex-col gap-3" data-testid="stock-untracked">
              <h3 className="text-lg leading-tight font-bold">{p.name}{p.pack && <span className="font-normal text-stone-700">, {p.pack}</span>}</h3>
              <TileSheet variant="button" icon="📦" label="Ghi số trong kho" title="Kho hàng">
                <StockForm id={p.id} name={p.name} pack={p.pack} have={null} cost={null} />
              </TileSheet>
            </article>
          ))}
          {!shown.length && !waiting.length && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Không có món nào.</p>}
          {shown.length > pages * PAGE && <Link href={href({ xem: String(pages + 1) })} scroll={false} className="btn-line">Xem thêm</Link>}
        </section>
      )}
      {!products.length && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Kho đang trống. Bạn tải bảng mẫu, điền hàng rồi gửi lên một lần.</p>}
      {(batches?.length ?? 0) > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">Các lần nhập, đếm kho</h2>
          <ul className="card py-1!" data-testid="stock-batches">
            {batches!.map((b) => (
              <li key={b.id as string} className="border-b border-stone-200 py-3 last:border-0">
                <p className="flex items-baseline justify-between gap-3"><b>{formatDateVN(b.on_date as string)}</b><span className="shrink-0">{Number(b.spend) > 0 ? formatVND(Number(b.spend)) : `${b.lines} món`}</span></p>
                {b.note && <p className="break-words text-stone-700">{b.note as string}{Number(b.spend) > 0 ? `, ${b.lines} món` : ""}</p>}
                <details>
                  <summary className="cursor-pointer py-2 font-semibold text-red-700">Ghi nhầm lần này</summary>
                  <form action={undoReceive} className="flex flex-col gap-2 pb-2">
                    <input type="hidden" name="batch" value={b.id as string} />
                    <p>Bỏ lần này thì kho và tiền nhập trở về như trước.</p>
                    <button className="btn-line text-red-700!">Bỏ lần nhập này</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-stone-600">Chỉ bạn thấy số trong kho và giá nhập. Bà con chỉ thấy còn hàng hay hết hàng.</p>
    </>
  );
}

export default function WarehousePage({ searchParams }: PageProps<"/cua-hang/kho">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Kho hàng</h1>
      <Link href="/cua-hang/bang-hang" className="btn-primary"><Ico e="📋" /> Nhập hàng bằng Excel</Link>
      <Suspense fallback={<Loading />}>
        <Warehouse searchParams={searchParams as Promise<Query>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
