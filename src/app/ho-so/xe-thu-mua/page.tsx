import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { buyerHasTruck } from "@/lib/deal";
import { getCurrentProfile } from "@/lib/supabase/server";
import { TruckForm } from "./truck-form";

async function Truck() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "buyer") redirect("/ho-so");
  const has = profile.buy_truck ?? (buyerHasTruck(profile) ? true : null);
  return (
    <div className="flex flex-col gap-5 pt-4">
      <Link href="/ho-so" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Tôi</Link>
      <h1 className="text-3xl leading-tight font-extrabold text-brand">Bạn có xe tới lấy hàng không?</h1>
      <TruckForm has={has} vehicles={profile.vehicles ?? []} tons={profile.buy_truck_kg ? String(profile.buy_truck_kg / 1000).replace(".", ",") : ""} />
    </div>
  );
}

export default function TruckPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Truck />
      </Suspense>
      <AppNav />
    </>
  );
}
