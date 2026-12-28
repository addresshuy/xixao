import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { getCurrentProfile } from "@/lib/supabase/server";
import { PlaceForm } from "./place-form";

async function Place() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "buyer") redirect("/ho-so");
  return (
    <div className="flex flex-col gap-5 pt-4">
      <Link href="/thu-mua" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Quầy thu mua</Link>
      <h1 className="text-3xl leading-tight font-extrabold text-brand">Bạn mua hàng cho nơi nào?</h1>
      <PlaceForm kind={profile.buy_kind} place={profile.receive_place ?? ""} hours={profile.receive_hours ?? ""} market={profile.buy_market ?? ""} />
    </div>
  );
}

export default function PlacePage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Place />
      </Suspense>
      <AppNav />
    </>
  );
}
