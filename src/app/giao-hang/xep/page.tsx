import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { localPhone, todayVN } from "@/lib/constants";
import { DEAL_COLUMNS, dealKg, type Deal } from "@/lib/deal";
import { dealTruck, onTrip } from "@/lib/deliveries";
import { formatQty } from "@/lib/market";
import { getCurrentProfile } from "@/lib/supabase/server";
import { loadDelivery } from "../load";
import { DealLine } from "../parts";
import { PlanForm, type Driver } from "./plan-form";

type Search = { don?: string | string[]; thay?: string };

/** Xếp người đi lấy hàng cho một hoặc nhiều đơn (?don=...), hoặc đổi người của chuyến cũ (?thay=). */
async function Plan({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "buyer") redirect("/giao-hang");
  const sp = await searchParams;
  const old = sp.thay ? await loadDelivery(supabase, sp.thay) : null;
  if (sp.thay && (!old || old.buyer_id !== userId || old.state !== "cho" || onTrip(old))) redirect("/giao-hang");
  const ids = [sp.don ?? []].flat().filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 20);
  if (!old && !ids.length) redirect("/giao-hang");
  const q = supabase.from("produce_offers").select(DEAL_COLUMNS).eq("buyer_id", userId).eq("status", "accepted");
  const [{ data }, { data: past }] = await Promise.all([
    old ? q.eq("delivery_id", old.id) : q.in("id", ids).is("delivery_id", null),
    supabase.from("deliveries").select("driver_name, driver_phone").eq("buyer_id", userId).not("driver_name", "is", null).order("created_at", { ascending: false }).limit(40),
  ]);
  const deals = ((data ?? []) as unknown as Deal[]).filter((d) => old || dealTruck(d) === "buyer");
  if (!deals.length) redirect("/giao-hang");
  const mine = localPhone(profile.phone ?? "");
  const drivers: Driver[] = [];
  for (const p of (past ?? []) as Driver[]) if (p.driver_phone !== mine && drivers.length < 4 && !drivers.some((x) => x.driver_name === p.driver_name && x.driver_phone === p.driver_phone)) drivers.push(p);
  const today = todayVN();
  const first = deals.map((d) => d.pickup_date).sort()[0];
  const self = !!old && old.driver_phone === mine;
  return (
    <div className="flex flex-col gap-5 pt-4">
      <Link href={old ? `/giao-hang/${old.id}` : "/giao-hang"} className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Hàng về</Link>
      <h1 className="text-3xl leading-tight font-extrabold text-brand">Ai đi lấy hàng?</h1>
      <section className="card py-1!" data-testid="plan-goods">
        {deals.map((d) => <p key={d.id} className="flex items-center gap-3 border-b border-stone-200 py-3 last:border-0"><DealLine d={d} me={userId} /></p>)}
        {deals.length > 1 && <p className="border-t border-stone-200 py-3 text-lg font-bold">{deals.length} chỗ lấy, tổng {formatQty(deals.reduce((s, d) => s + dealKg(d), 0))}</p>}
      </section>
      <PlanForm
        offers={deals.map((d) => d.id)}
        replace={old?.id ?? null}
        today={today}
        date={old && old.ship_date >= today ? old.ship_date : first > today ? first : today}
        time={old?.ship_time ?? null}
        to={old?.to_place ?? profile.receive_place ?? ""}
        hours={profile.receive_hours}
        drivers={drivers}
        who={old ? (self ? "toi" : "nguoi") : null}
        name={self ? "" : (old?.driver_name ?? "")}
        phone={self ? "" : (old?.driver_phone ?? "")}
      />
    </div>
  );
}

export default function PlanPage({ searchParams }: PageProps<"/giao-hang/xep">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Plan searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </>
  );
}
