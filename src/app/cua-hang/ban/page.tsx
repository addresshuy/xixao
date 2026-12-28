import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { formatDateVN } from "@/lib/constants";
import { formatVND } from "@/lib/money";
import { SALE_COLUMNS, SHIP_STATES, type Sale } from "@/lib/shop-sales";
import { qtyText } from "@/lib/supply-groups";
import { requireDealer } from "../guard";

const PAGE = 30;
type Query = { loc?: string; q?: string; xem?: string };

/** Sổ bán hàng: ai mua gì, trả đủ chưa. */
async function Sales({ searchParams }: { searchParams: Promise<Query> }) {
  const { supabase, userId } = await requireDealer();
  const sp = await searchParams;
  const debt = sp.loc === "thieu";
  const q = (sp.q ?? "").replace(/[%_\\,()]/g, " ").trim().slice(0, 40);
  const pages = Math.max(1, Math.min(30, Number.parseInt(sp.xem ?? "1", 10) || 1));
  let list = supabase.from("shop_sales").select(SALE_COLUMNS, { count: "exact" }).eq("owner_id", userId).order("sold_on", { ascending: false }).order("created_at", { ascending: false });
  if (debt) list = list.is("cancelled_at", null).gt("owed", 0);
  const digits = q.replace(/\D/g, "");
  if (q) list = digits.length >= 3 ? list.ilike("buyer_phone", `%${digits.replace(/^0/, "")}%`) : list.ilike("buyer_name", `%${q}%`);
  const [{ data, count }, { data: owing }] = await Promise.all([
    list.range(0, pages * PAGE - 1),
    supabase.from("shop_sales").select("owed").eq("owner_id", userId).is("cancelled_at", null).gt("owed", 0).limit(1000),
  ]);
  const sales = (data ?? []) as unknown as Sale[];
  const total = (owing ?? []).reduce((s, x) => s + Number(x.owed), 0);
  const href = (o: Query) => {
    const s = new URLSearchParams(Object.entries({ loc: debt ? "thieu" : "", q, ...o }).filter(([, v]) => v) as [string, string][]);
    return `/cua-hang/ban${s.size ? `?${s}` : ""}`;
  };
  return (
    <>
      {(owing?.length ?? 0) > 0 && (
        <p className="card flex items-baseline justify-between gap-3" data-testid="owed-total"><span className="text-lg">{owing!.length} đơn còn thiếu</span><b className="text-2xl text-red-700">{formatVND(total)}</b></p>
      )}
      <form action="/cua-hang/ban" className="flex gap-2" role="search">
        {debt && <input type="hidden" name="loc" value="thieu" />}
        <input name="q" defaultValue={sp.q ?? ""} className="input flex-1" placeholder="Tên hoặc số khách" aria-label="Tìm khách" />
        <button className="btn-soft shrink-0">Tìm</button>
      </form>
      <nav className="flex gap-2" aria-label="Lọc đơn">
        {[["", "Tất cả"], ["thieu", "Còn thiếu tiền"]].map(([v, t]) => (
          <Link key={v} href={href({ loc: v })} scroll={false} aria-current={debt === !!v ? "true" : undefined} className={`chip px-4! ${debt === !!v ? "bg-brand! text-white!" : ""}`}>{t}</Link>
        ))}
      </nav>
      {!sales.length && <p className="rounded-2xl bg-stone-50 p-4 text-lg">{q || debt ? "Không có đơn nào." : "Chưa ghi đơn nào. Có khách mua, bạn bấm Ghi bán hàng."}</p>}
      <ul className="flex flex-col gap-3">
        {sales.map((s) => (
          <li key={s.id}>
            <Link href={`/cua-hang/ban/${s.id}`} className={`card flex items-start justify-between gap-3 ${s.cancelled_at ? "opacity-60" : ""}`} data-testid="sale">
              <span className="min-w-0">
                <b className="block text-lg leading-tight">{s.buyer_name ?? "Khách lẻ"}</b>
                {s.items.slice(0, 3).map((i) => <span key={i.id} className="block">{qtyText(Number(i.qty), i.pack)} {i.name}</span>)}
                {s.items.length > 3 && <span className="block">và {s.items.length - 3} món nữa</span>}
                <span className="text-stone-600">{formatDateVN(s.sold_on)}{s.ship !== "lay" && !s.cancelled_at ? `, ${SHIP_STATES[s.ship_state].label.toLowerCase()}` : ""}</span>
              </span>
              <span className="shrink-0 text-right">
                <b className="block text-lg">{formatVND(Number(s.total))}</b>
                {s.cancelled_at ? "Đã huỷ" : Number(s.owed) > 0 ? <span className="font-semibold text-red-700">Thiếu {formatVND(Number(s.owed))}</span> : <span className="text-brand-dark">Đã trả đủ</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {(count ?? 0) > pages * PAGE && <Link href={href({ xem: String(pages + 1) })} scroll={false} className="btn-line">Xem thêm</Link>}
    </>
  );
}

export default function SalesPage({ searchParams }: PageProps<"/cua-hang/ban">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Sổ bán hàng</h1>
      <Link href="/cua-hang/ban/moi" className="btn-primary"><Ico e="➕" /> Ghi bán hàng</Link>
      <Suspense fallback={<Loading />}>
        <Sales searchParams={searchParams as Promise<Query>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
