import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { PlotForm } from "./plot-form";

async function NewPlotContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/ruong-cua-toi" className="text-green-800 underline">← Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Thêm thửa ruộng / vườn</h1>
      </div>
      <PlotForm today={todayVN()} defaultLat={profile.lat} defaultLng={profile.lng} />
    </div>
  );
}

export default function NewPlotPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewPlotContent />
      </Suspense>
      <AppNav />
    </>
  );
}
