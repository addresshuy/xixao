import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ShareButton } from "@/components/share-button";
import { formatDateVN } from "@/lib/constants";
import { dong, SHOP_STATUS, type OrderLine } from "@/lib/family";
import { getCurrentProfile } from "@/lib/supabase/server";
import { markPaid, setShopStatus } from "../actions";

type Order = { id: string; buyer_name: string; buyer_phone: string; lines: OrderLine[]; total: number; paid: boolean; created_at: string };

/** Gom đơn một đợt: link chia sẻ, cộng theo món, danh sách người đặt, đánh dấu đã chuyển khoản. */
async function Orders({ searchParams }: { searchParams: Promise<{ id?: string; moi?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const sp = await searchParams;
  let q = supabase.from("family_shops").select("id, code, title, ship_date, pickup, status, owner_id, parent_id").or(`owner_id.eq.${userId},parent_id.eq.${userId}`);
  q = sp.id && /^[0-9a-f-]{36}$/.test(sp.id) ? q.eq("id", sp.id) : q.order("created_at", { ascending: false });
  const { data: shop } = await q.limit(1).maybeSingle();
  if (!shop) {
    if (sp.id) notFound();
    return (
      <p className="rounded-2xl bg-stone-50 p-4 text-lg">
        Chưa có đợt đặt hàng nào. <Link href="/nha-minh/dat-hang" className="text-brand underline">Mở đợt đầu tiên</Link>
      </p>
    );
  }
  const owner = shop.owner_id === userId;
  const [{ data: items }, { data: orderRows }] = await Promise.all([
    supabase.from("family_shop_items").select("id, name, unit, price, seller").eq("shop_id", shop.id).order("sort"),
    supabase.from("family_orders").select("id, buyer_name, buyer_phone, lines, total, paid, created_at").eq("shop_id", shop.id).order("created_at"),
  ]);
  const orders = (orderRows ?? []) as Order[];
  const qty = (item: string) => orders.reduce((s, o) => s + o.lines.filter((l) => l.item === item).reduce((a, l) => a + l.qty, 0), 0);
  const total = orders.reduce((s, o) => s + Number(o.total), 0);
  const paid = orders.filter((o) => o.paid).reduce((s, o) => s + Number(o.total), 0);
  const path = `/nha/${shop.code}`;

  return (
    <div className="flex flex-col gap-4">
      {sp.moi && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status"><Ico e="✅" /> Đã mở trang đặt hàng. Gửi link cho bạn bè, đồng nghiệp nhé.</p>}
      <div>
        <h1 className="text-2xl font-extrabold text-brand">{shop.title}</h1>
        <p className="text-stone-600">
          {SHOP_STATUS[shop.status]}, gửi xe {formatDateVN(shop.ship_date)}
          {shop.pickup ? `, nhận ở ${shop.pickup}` : ""}
        </p>
      </div>
      {shop.status === "open" && owner && (
        <div className="flex flex-col gap-2 rounded-3xl border-2 border-brand p-4">
          <p className="font-semibold">Link đặt hàng (không cần cài app):</p>
          <p className="break-all rounded-xl bg-stone-50 p-2 font-mono" data-testid="shop-link">{path}</p>
          <ShareButton title={shop.title} text="Hàng quê nhà mình, đặt trước để gửi xe lên nè" path={path} className="min-h-13 rounded-full bg-brand text-lg font-bold text-white" />
        </div>
      )}

      <section className="flex flex-col gap-2 rounded-3xl bg-amber-50 p-4" data-testid="shop-totals">
        <h2 className="text-lg font-bold">Cần gom cho xe</h2>
        {(items ?? []).map((it) => (
          <p key={it.id} className="flex justify-between gap-2 text-lg">
            <span>{it.name}{it.seller ? <span className="text-stone-600"> ({it.seller})</span> : null}</span>
            <b>{qty(it.id)} {it.unit}</b>
          </p>
        ))}
        <p className="border-t border-amber-200 pt-2 text-lg">
          {orders.length} đơn, <b>{dong(total)}</b>, đã chuyển <b className="text-brand">{dong(paid)}</b>
        </p>
      </section>

      <section className="flex flex-col gap-2" data-testid="shop-orders">
        <h2 className="text-lg font-bold">Người đặt</h2>
        {orders.length === 0 && <p className="text-stone-600">Chưa có ai đặt.</p>}
        {orders.map((o) => (
          <div key={o.id} className="flex flex-col gap-1 rounded-2xl border border-stone-200 bg-white p-3" data-testid="shop-order">
            <p className="flex justify-between gap-2">
              <b className="text-lg">{o.buyer_name}</b>
              <a href={`tel:${o.buyer_phone}`} className="text-brand underline">{o.buyer_phone}</a>
            </p>
            <p className="text-stone-700">{o.lines.map((l) => `${l.name} ${l.qty} ${l.unit}`).join(", ")}</p>
            <div className="flex items-center justify-between gap-2">
              <b>{dong(o.total)}</b>
              {owner ? (
                <form action={markPaid}>
                  <input type="hidden" name="id" value={o.id} />
                  <input type="hidden" name="paid" value={o.paid ? "0" : "1"} />
                  <button className={`min-h-11 rounded-full px-4 font-bold ${o.paid ? "bg-mint text-brand-dark" : "border-2 border-brand text-brand"}`}>
                    {o.paid ? "✓ Đã chuyển khoản" : "Đánh dấu đã chuyển"}
                  </button>
                </form>
              ) : (
                <span className={o.paid ? "font-bold text-brand" : "text-stone-600"}>{o.paid ? "Đã chuyển" : "Chưa chuyển"}</span>
              )}
            </div>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap gap-2">
        {shop.status === "open" && (
          <form action={setShopStatus}>
            <input type="hidden" name="id" value={shop.id} />
            <input type="hidden" name="status" value="closed" />
            <button className="min-h-13 rounded-full border-2 border-stone-400 px-5 text-lg font-bold">Đóng đơn</button>
          </form>
        )}
        {shop.status === "closed" && owner && (
          <form action={setShopStatus}>
            <input type="hidden" name="id" value={shop.id} />
            <input type="hidden" name="status" value="open" />
            <button className="min-h-13 rounded-full border-2 border-brand px-5 text-lg font-bold text-brand">Mở lại</button>
          </form>
        )}
        {shop.status !== "sent" && (
          <form action={setShopStatus}>
            <input type="hidden" name="id" value={shop.id} />
            <input type="hidden" name="status" value="sent" />
            <button className="min-h-13 rounded-full bg-brand px-5 text-lg font-bold text-white"><Ico e="🚌" /> Đã gửi xe</button>
          </form>
        )}
      </div>
      <p className="text-sm text-stone-500">App không giữ tiền. Người đặt chuyển khoản thẳng cho bạn, bạn tự đánh dấu.</p>
    </div>
  );
}

export default function OrdersPage({ searchParams }: PageProps<"/nha-minh/don">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/nha-minh" className="back"><Ico e="←" /> Con cháu ở xa</Link>
      <Suspense fallback={<Loading />}>
        <Orders searchParams={searchParams as Promise<{ id?: string; moi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
