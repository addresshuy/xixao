import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor, todayVN } from "@/lib/constants";
import { HAULER_COLUMNS, type Hauler } from "@/lib/haul";
import { formatMoneyShort } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { HaulerForm } from "./hauler-form";

async function MyTruck() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { data } = await supabase.from("profiles").select(HAULER_COLUMNS).eq("id", userId).single();
  const h = data as Hauler;
  const month = todayVN().slice(0, 7);
  const { data: done } = await supabase
    .from("haul_trips")
    .select("agreed_price")
    .eq("driver_id", userId)
    .eq("status", "done")
    .gte("done_at", `${month}-01T00:00:00+07:00`);
  const earned = (done ?? []).reduce((s, r) => s + Number(r.agreed_price ?? 0), 0);
  return (
    <>
      {h.haul_trip_count > 0 && (
        <div className="grid grid-cols-3 gap-2 rounded-3xl bg-mint p-4 text-center" data-testid="hauler-stats">
          <div><p className="text-2xl font-extrabold">{h.haul_trip_count}</p><p className="text-stone-700">chuyến</p></div>
          <div><p className="text-2xl font-extrabold">{h.rating_count ? <><Ico e="⭐" /> {Number(h.rating_avg).toFixed(1).replace(".", ",")}</> : "–"}</p><p className="text-stone-700">sao</p></div>
          <div><p className="text-2xl font-extrabold">{earned ? formatMoneyShort(earned) : "–"}</p><p className="text-stone-700">tháng này</p></div>
        </div>
      )}
      <HaulerForm h={h} />
    </>
  );
}

export default function MyTruckPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/xe-cho" className="back"><Ico e="←" /> Xe chở hàng</Link>
      <div>
        <h1 className="text-2xl font-extrabold text-brand"><Ico e="🚚" /> Xe của tôi</h1>
        <p className="text-stone-600">Bật nhận chở hàng thì có chuyến quanh bạn, app báo ngay. Giá bạn và chủ hàng tự thoả qua điện thoại.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <MyTruck />
      </Suspense>
      <AppNav />
    </div>
  );
}
