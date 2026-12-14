import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { PLOT_COLUMNS, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { PlotCard } from "./plot-card";
import { FarmScene } from "@/components/farm-scene";

async function MyPlotsContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");

  const { data } = await supabase
    .from("plots")
    .select(PLOT_COLUMNS)
    .eq("owner_id", userId)
    .order("harvest_date", { ascending: true });
  const plots = (data ?? []) as Plot[];
  const growing = plots.filter((p) => p.status === "growing");
  const harvested = plots.filter((p) => p.status === "harvested");

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/cua-toi" className="text-green-800 underline">← Ruộng nhà mình</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Ruộng của tôi</h1>
      </div>
      <FarmScene plots={growing.length ? growing : plots} />
      <Link href="/ruong-cua-toi/them" className="btn-primary text-center">+ Thêm thửa ruộng / vườn</Link>
      {growing.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-center text-stone-600">
          Bạn chưa thêm thửa nào. Thêm một thửa để app lên kế hoạch bón phân, phun thuốc và thu hoạch giúp bạn.
        </p>
      )}
      {growing.map((p) => <PlotCard key={p.id} plot={p} />)}
      {harvested.length > 0 && (
        <>
          <h2 className="mt-2 text-xl font-bold">Đã thu hoạch</h2>
          {harvested.map((p) => <PlotCard key={p.id} plot={p} />)}
        </>
      )}
    </div>
  );
}

export default function MyPlotsPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyPlotsContent />
      </Suspense>
      <AppNav />
    </>
  );
}
