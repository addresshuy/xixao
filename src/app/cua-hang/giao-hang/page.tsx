import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { SALE_COLUMNS, type Sale } from "@/lib/shop-sales";
import { DeliveryCard } from "../ban/delivery-card";
import { requireDealer } from "../guard";

/** Các đơn phải giao: ngày gần trước, có số khách và số người chở. */
async function Deliveries({ searchParams }: { searchParams: Promise<{ xong?: string }> }) {
  const { supabase, userId } = await requireDealer();
  const done = (await searchParams).xong === "1";
  const q = supabase.from("shop_sales").select(SALE_COLUMNS).eq("owner_id", userId).neq("ship", "lay").is("cancelled_at", null);
  const { data } = done
    ? await q.eq("ship_state", "xong").order("shipped_at", { ascending: false }).limit(50)
    : await q.neq("ship_state", "xong").order("ship_on", { nullsFirst: false }).order("created_at").limit(200);
  const list = (data ?? []) as unknown as Sale[];
  const today = todayVN();
  return (
    <>
      <nav className="flex gap-2" aria-label="Lọc giao hàng">
        {[[false, "Cần giao"], [true, "Đã giao"]].map(([v, t]) => (
          <Link key={String(t)} href={v ? "/cua-hang/giao-hang?xong=1" : "/cua-hang/giao-hang"} scroll={false} aria-current={done === v ? "true" : undefined} className={`chip px-4! ${done === v ? "bg-brand! text-white!" : ""}`}>{t}</Link>
        ))}
      </nav>
      {!list.length && <p className="rounded-2xl bg-stone-50 p-4 text-lg">{done ? "Chưa giao đơn nào." : "Không có đơn nào cần giao. Khi ghi bán hàng, bạn chọn Cửa hàng chở hoặc Tìm người chở thì đơn hiện ở đây."}</p>}
      {list.map((s) => <DeliveryCard key={s.id} s={s} today={today} link />)}
    </>
  );
}

export default function DeliveriesPage({ searchParams }: PageProps<"/cua-hang/giao-hang">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Giao hàng</h1>
      <Suspense fallback={<Loading />}>
        <Deliveries searchParams={searchParams as Promise<{ xong?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
