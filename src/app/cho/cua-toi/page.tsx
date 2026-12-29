import { ChevronRight, Plus, type LucideIcon, Phone, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { ListingCard, RequestCard } from "@/components/listing-card";
import { Loading } from "@/components/loading";
import { PendingCalls } from "@/components/pending-calls";
import { todayVN } from "@/lib/constants";
import { dealOther, dealOwed, dealTab, type Deal, type DealTab } from "@/lib/deal";
import { needsDriver } from "@/lib/deliveries";
import { loadDeals } from "@/lib/deal-load";
import { LISTING_COLUMNS, REQUEST_COLUMNS, type BuyRequest, type Listing } from "@/lib/market";
import { formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { DealCard, dealAsk } from "./deal-card";

function More({ href, icon: Icon, title, sub }: { href: string; icon: LucideIcon; title: string; sub: string }) {
  return (
    <li className="border-b border-stone-200 last:border-0">
      <Link href={href} className="flex min-h-16 items-center gap-3 py-2">
        <Icon aria-hidden className="h-7 w-7 shrink-0 text-brand" />
        <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{title}</b><span className="text-stone-600">{sub}</span></span>
        <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
      </Link>
    </li>
  );
}

/** Đơn mua (thương lái) hoặc Đơn bán (chủ ruộng): chưa đủ tiền, đang mua bán, đã đủ. Việc cần mình bấm đứng đầu. */
async function MyDeals({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const role = profile?.role ?? null;
  if (role !== "farmer" && role !== "buyer") redirect("/cho");
  const buyer = role === "buyer";
  const today = todayVN();
  const [{ tab: raw }, deals] = await Promise.all([searchParams, loadDeals(supabase, userId)]);

  const by: Record<DealTab, Deal[]> = { chua: [], dang: [], du: [] };
  for (const d of deals) {
    const t = dealTab(d);
    if (t) by[t].push(d);
  }
  const asks = deals.filter((d) => dealAsk(d, userId));
  const askIds = new Set(asks.map((d) => d.id));
  const tab: DealTab = raw === "chua" || raw === "dang" || raw === "du" ? raw : by.chua.length ? "chua" : "dang";
  // Trễ hẹn lâu nhất lên trước; đơn đang làm thì tới ngày cân trước đứng trước
  by.chua.sort((a, b) => (a.pay_due ?? "9999").localeCompare(b.pay_due ?? "9999"));
  by.dang.sort((a, b) => a.pickup_date.localeCompare(b.pickup_date));
  const list = by[tab].filter((d) => !askIds.has(d.id));
  const owes = (buying: boolean) => by.chua.filter((d) => dealOther(d, userId).buying === buying);
  const toGet = owes(false);
  const toPay = owes(true);
  const sum = (l: Deal[]) => l.reduce((s, d) => s + dealOwed(d), 0);
  const TABS: { v: DealTab; t: string }[] = [
    { v: "chua", t: "Chưa đủ" },
    { v: "dang", t: buyer ? "Đang mua" : "Đang bán" },
    { v: "du", t: "Đã đủ" },
  ];
  const empty: Record<DealTab, string> = {
    chua: buyer ? "Bạn không còn thiếu tiền ai." : "Không ai còn thiếu tiền bạn.",
    dang: asks.length ? "Các đơn đang làm nằm ở phần trên." : buyer ? "Chưa có đơn nào đang mua. Bà con chào hàng, bạn kiểm rồi chốt giá thì đơn nằm ở đây." : "Chưa có đơn nào đang bán. Đăng bán để chợ, bách hoá gọi, chốt giá xong thì ghi lại.",
    du: "Chưa có đơn nào trả đủ tiền.",
  };
  const noDriver = buyer ? deals.filter((d) => d.buyer_id === userId && needsDriver(d)).length : 0;
  const now = by.dang.filter((d) => d.status === "accepted" && d.pickup_date <= today && !askIds.has(d.id));

  let mine: React.ReactNode;
  if (!buyer) {
    const { data } = await supabase.from("produce_listings").select(LISTING_COLUMNS).eq("owner_id", userId).order("created_at", { ascending: false }).limit(30);
    const rows = (data ?? []) as unknown as Listing[];
    mine = (
      <section className="flex flex-col gap-3" data-testid="my-listings">
        <h2 className="text-xl font-bold">Hàng tôi đăng bán</h2>
        {rows.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Bạn chưa đăng bán gì.</p>}
        {rows.map((l) => <ListingCard key={l.id} l={l} />)}
        <Link href="/cho/ban" className="btn-soft"><Plus aria-hidden className="h-6 w-6" /> Đăng bán nông sản</Link>
      </section>
    );
  } else {
    const { data } = await supabase.from("buy_requests").select(REQUEST_COLUMNS).eq("buyer_id", userId).order("created_at", { ascending: false }).limit(30);
    const rows = (data ?? []) as unknown as BuyRequest[];
    mine = (
      <section className="flex flex-col gap-3" data-testid="my-requests">
        <h2 className="text-xl font-bold">Bảng giá tôi đang mua</h2>
        {rows.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Bạn chưa ghi loại nào.</p>}
        {rows.map((r) => <RequestCard key={r.id} r={r} />)}
        <Link href="/cho/can-mua/moi" className="btn-soft"><Plus aria-hidden className="h-6 w-6" /> Thêm loại cần mua</Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4 pt-2">
      <h1 className="text-3xl font-extrabold text-brand">{buyer ? "Đơn mua của tôi" : "Đơn bán của tôi"}</h1>
      {buyer && (
        <Link href="/giao-hang" className={`flex min-h-16 items-center gap-3 rounded-2xl border px-4 py-3 ${noDriver ? "border-amber-300 bg-amber-50" : "border-stone-200 bg-white"}`} data-testid="incoming-link">
          <Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" />
          <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">Hàng về</b>{noDriver ? `${noDriver} đơn chưa có người đi lấy` : "Ai đi lấy, hàng nào sắp tới"}</span>
          <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
        </Link>
      )}
      <PendingCalls supabase={supabase} userId={userId} role={role} />
      {asks.length > 0 && (
        <section className="flex flex-col gap-3" data-testid="deal-asks">
          <h2 className="text-xl font-bold">Cần bạn trả lời ({asks.length})</h2>
          {asks.map((d) => <DealCard key={d.id} d={d} me={userId} today={today} />)}
        </section>
      )}
      {now.length > 0 && tab !== "dang" && (
        <Link href="?tab=dang" className="flex min-h-14 items-center justify-between rounded-2xl border border-amber-300 bg-amber-50 px-4 font-bold">{now.length} đơn tới ngày cân <ChevronRight aria-hidden className="h-6 w-6" /></Link>
      )}

      <nav className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1" aria-label="Loại đơn">
        {TABS.map((t) => (
          <Link key={t.v} href={`?tab=${t.v}`} scroll={false} aria-current={tab === t.v ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center rounded-xl text-center leading-tight ${tab === t.v ? "bg-brand font-bold text-white" : "font-semibold text-stone-700"}`} data-testid={`tab-${t.v}`}>
            {t.t}<b>{by[t.v].length}</b>
          </Link>
        ))}
      </nav>
      {tab === "chua" && toGet.length > 0 && (
        <p className="rounded-2xl border border-red-200 bg-red-50 p-4" data-testid="owed-to-me"><span className="block font-semibold">Người ta còn thiếu bạn</span><b className="text-3xl font-extrabold text-red-700">{formatVND(sum(toGet))}</b></p>
      )}
      {tab === "chua" && toPay.length > 0 && (
        <p className="rounded-2xl border border-red-200 bg-red-50 p-4" data-testid="owed-by-me"><span className="block font-semibold">Bạn còn phải trả</span><b className="text-3xl font-extrabold text-red-700">{formatVND(sum(toPay))}</b></p>
      )}
      <section className="flex flex-col gap-3" data-testid="deal-list">
        {list.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">{empty[tab]}</p>}
        {list.map((d) => <DealCard key={d.id} d={d} me={userId} today={today} />)}
      </section>

      {buyer && <Link href="/cho/chot?ngoai=1" className="btn-line"><Plus aria-hidden className="h-6 w-6" /> Ghi lô mua ngoài app</Link>}
      <ul className="card py-1!">
        <More href="/cuoc-goi" icon={Phone} title="Đã gọi, đã nhắn" sub="Coi lại ai gọi, gọi ai, ngày nào" />
        <More href="/thu-chi" icon={Wallet} title="Sổ thu chi" sub={buyer ? "Vốn, lời từng lô" : "Tiền bán vào sổ sẵn"} />
      </ul>
      {mine}
    </div>
  );
}

export default function MyMarketPage({ searchParams }: PageProps<"/cho/cua-toi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyDeals searchParams={searchParams as Promise<{ tab?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
