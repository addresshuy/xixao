import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { BID_COLUMNS, TRIP_COLUMNS, tripTitle, type HaulBid, type HaulTrip } from "@/lib/haul";
import { NO_SLOT, shiftFromText } from "@/lib/gio";
import { loadBusy, loadSlots } from "@/lib/lich-ban";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ClaimForm } from "./claim-form";

const nghin = (n: number | null) => (n ? String(Number(n) / 1000).replace(".", ",") : "");

/** Ghi giá chở vừa chốt qua điện thoại. Chủ hàng bấm "Đúng rồi" là xong. */
async function Claim({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data }, { data: bid }] = await Promise.all([
    supabase.from("haul_trips").select(`${TRIP_COLUMNS}, owner:profiles!haul_trips_owner_id_fkey(full_name)`).eq("id", id).maybeSingle(),
    supabase.from("haul_bids").select(BID_COLUMNS).eq("trip_id", id).eq("driver_id", userId).maybeSingle(),
  ]);
  const t = data as unknown as (HaulTrip & { owner: { full_name: string | null } | null }) | null;
  if (!t || t.status !== "open" || t.owner_id === userId) redirect(`/xe-cho/${id}`);
  const b = bid as HaulBid | null;
  const today = todayVN();
  const [busy, slots] = await Promise.all([loadBusy(supabase, userId, today), loadSlots(supabase, userId)]);
  const slot = slots.get(`trip:${id}`) ?? { ...NO_SLOT, shift: shiftFromText(b?.trip_time ?? t.trip_time) };
  const date = b?.trip_date ?? t.trip_date;
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={`/xe-cho/${id}`} className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Quay lại</Link>
      <h1 className="text-3xl font-extrabold text-brand">Ghi giá chở</h1>
      <p className="text-stone-600">{tripTitle(t)} cho {t.owner?.full_name ?? "chủ hàng"}. App điền sẵn, khác thì sửa.</p>
      <ClaimForm trip={id} price={nghin(b?.price ?? t.price_offer)} date={date < today ? today : date} slot={slot} busy={busy.filter((x) => x.sure && x.ref !== `trip:${id}`)} place={{ lat: t.lat, lng: t.lng }} later={!!b?.pay_later} today={today} />
    </div>
  );
}

export default function ClaimPage({ params }: PageProps<"/xe-cho/[id]/ghi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Claim params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
