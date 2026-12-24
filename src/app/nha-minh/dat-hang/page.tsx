import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { cropOf } from "@/lib/crops";
import { loadFamily } from "@/lib/family";
import { loadBoard } from "@/lib/price-board";
import { PLOT_COLUMNS, type Plot } from "@/lib/plots";
import { refOf, vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { readVariety } from "@/lib/variety";
import { ShopForm, type ShopPlot } from "./shop-form";

async function OpenShop({ searchParams }: { searchParams: Promise<{ nha?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { nha } = await searchParams;
  const fam = await loadFamily(supabase, userId);
  // Bán cho nhà nào: con cháu chọn nhà ba mẹ; chủ ruộng tự bán thì là nhà mình
  const homes = [
    ...fam.parents.map((l) => ({ id: l.parent_id, name: l.person?.full_name ?? "Nhà", at: l.person })),
    ...(profile?.role === "farmer" ? [{ id: userId, name: "Ruộng của tôi", at: profile }] : []),
  ];
  if (!homes.length) {
    return (
      <div className="flex flex-col gap-3 rounded-3xl bg-stone-50 p-4 text-lg">
        <p>Bạn chưa được mời xem ruộng nhà nào. Nhờ ba mẹ mở <b>Con cháu ở xa</b> và gửi link mời để bán hàng quê cho bạn bè.</p>
        <Link href="/nha-minh" className="text-brand underline">Tới mục Con cháu ở xa</Link>
      </div>
    );
  }
  const home = homes.find((h) => h.id === nha) ?? homes[0];
  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("owner_id", home.id).in("status", ["growing", "harvested"]).order("harvest_date");
  const board = await loadBoard(supabase, home.at ? { lat: home.at.lat ?? null, lng: home.at.lng ?? null, district: home.at.district ?? null } : null);
  const plots: ShopPlot[] = ((data ?? []) as Plot[]).slice(0, 5).map((p) => {
    const c = cropOf(p);
    const v = readVariety(p.variety)?.name;
    const ref = refOf(board, p.crop);
    return { id: p.id, name: p.name, icon: c.icon, label: v ? `${c.label} ${v}` : c.label, hint: ref ? `${vnd(ref.price)} một ký` : null };
  });
  return (
    <div className="flex flex-col gap-4">
      {homes.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Chọn nhà">
          {homes.map((h) => (
            <Link key={h.id} href={`/nha-minh/dat-hang?nha=${h.id}`} className={`chip ${h.id === home.id ? "bg-brand! text-white!" : ""}`}>
              <Ico e="🏠" /> {h.name}
            </Link>
          ))}
        </nav>
      )}
      <ShopForm key={home.id} parent={home.id === userId ? null : home.id} plots={plots} minDate={todayVN()} defaultDate={todayVN(3)} />
    </div>
  );
}

export default function OpenShopPage({ searchParams }: PageProps<"/nha-minh/dat-hang">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/nha-minh" className="back"><Ico e="←" /> Con cháu ở xa</Link>
      <div>
        <h1 className="text-2xl font-extrabold text-brand"><Ico e="🧺" /> Đặt hàng nhà mình</h1>
        <p className="text-stone-600">Mở một trang để bạn bè, đồng nghiệp đặt hàng quê. Không cần cài app, chuyển khoản trực tiếp cho bạn.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <OpenShop searchParams={searchParams as Promise<{ nha?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
