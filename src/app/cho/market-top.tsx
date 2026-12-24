import { Ico } from "@/components/ico";
import Link from "next/link";
import { cropIcon, type MarketPrice } from "@/lib/market";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Đầu trang chợ: tiêu đề, 3 tab (nông sản đang bán, thương lái cần mua, vật tư của đại lý), bảng giá, nút đăng tin. */
export async function MarketTop({
  supabase,
  role,
  lat,
  lng,
  tab,
}: {
  supabase?: Supabase;
  role: string;
  lat?: number | null;
  lng?: number | null;
  tab: "ban" | "mua" | "vattu";
}) {
  // Trang theo nông sản đã có giá trên từng thẻ: chỉ trang Cần mua còn dải giá
  const { data } = supabase ? await supabase.rpc("market_prices", { p_lat: lat ?? null, p_lng: lng ?? null, p_km: 50, p_days: 30 }) : { data: null };
  const prices = ((data ?? []) as MarketPrice[]).filter((p) => p.deal_median != null || p.ask_median != null).slice(0, 8);
  const tabCls = (on: boolean) =>
    `flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full text-lg font-bold ${on ? "bg-brand text-white" : "text-brand-dark"}`;

  return (
    <>
      <header className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold text-brand">{tab === "vattu" ? "Vật tư nhà nông" : role === "buyer" && tab === "ban" ? "Tìm hàng" : "Chợ nông sản"}</h1>
        {(role === "farmer" || role === "buyer") && tab !== "vattu" && (
          <Link href="/cho/cua-toi" className="shrink-0 rounded-full bg-mint px-4 py-2 font-semibold text-brand-dark">
            <Ico e="📦" /> Đơn của tôi
          </Link>
        )}
      </header>

      <nav className="flex gap-1 rounded-full bg-mint p-1" aria-label="Xem">
        <Link href="/cho" className={tabCls(tab === "ban")} aria-current={tab === "ban" ? "page" : undefined}>
          Nông sản
        </Link>
        <Link href="/cho/can-mua" className={tabCls(tab === "mua")} aria-current={tab === "mua" ? "page" : undefined}>
          Cần mua
        </Link>
        <Link href="/cho/vat-tu" className={tabCls(tab === "vattu")} aria-current={tab === "vattu" ? "page" : undefined}>
          Vật tư
        </Link>
      </nav>

      {supabase && (
      <section aria-labelledby="bang-gia" className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-2">
          <h2 id="bang-gia" className="text-lg font-bold"><Ico e="💹" /> Giá trên Xì Xào (30 ngày, quanh 50 cây số)</h2>
          <Link href="/gia" className="shrink-0 font-semibold text-brand underline">Bảng giá ›</Link>
        </div>
        {prices.length === 0 ? (
          <p className="rounded-2xl bg-stone-50 p-3 text-stone-600">Chưa đủ tin để tính giá. Giá hiện ra khi bà con chốt đơn trên app.</p>
        ) : (
          <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {prices.map((p) => (
              <li key={p.crop} className="min-w-40 shrink-0 rounded-2xl border border-stone-200 bg-white p-3">
                <p className="font-semibold">
                  {cropIcon(p.crop)} {p.label}
                </p>
                {p.deal_median != null ? (
                  <>
                    <p className="text-xl font-extrabold text-brand">{p.deal_median.toLocaleString("vi-VN")}đ</p>
                    <p className="text-sm text-stone-600">giá đã chốt, {p.deal_n} đơn</p>
                  </>
                ) : (
                  <>
                    <p className="text-xl font-extrabold text-stone-800">{p.ask_median!.toLocaleString("vi-VN")}đ</p>
                    <p className="text-sm text-stone-600">giá chào bán, {p.ask_n} tin</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      {role === "farmer" && tab !== "vattu" && (
        <Link href="/cho/ban" className="btn-primary">
          <Ico e="🧺" /> Đăng bán nông sản
        </Link>
      )}
      {role === "buyer" && tab !== "vattu" && (
        <Link href="/cho/can-mua/moi" className="btn-primary">
          <Ico e="🛻" /> Đăng tin cần mua
        </Link>
      )}
    </>
  );
}
