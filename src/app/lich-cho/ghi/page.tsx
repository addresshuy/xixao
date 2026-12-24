import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { addDays, todayVN } from "@/lib/constants";
import { loadBusy } from "@/lib/lich-ban";
import { getCurrentProfile } from "@/lib/supabase/server";
import { OwnTripForm } from "./own-trip-form";

async function Own({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { ngay } = await searchParams;
  const today = todayVN();
  const date = ngay && /^\d{4}-\d{2}-\d{2}$/.test(ngay) && ngay >= today ? ngay : todayVN(1);
  const busy = (await loadBusy(supabase, userId, today)).filter((x) => x.sure);
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/lich-cho" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Lịch chở</Link>
      <h1 className="text-3xl font-extrabold text-brand">Ghi chuyến nhận ngoài app</h1>
      <p>Người quen gọi chở thì ghi vô đây cho khỏi quên, chở xong tính lời luôn. Chỉ mình bạn thấy.</p>
      <OwnTripForm busy={busy} today={today} min={addDays(today, -60)} date={date} />
    </div>
  );
}

export default function OwnTripPage({ searchParams }: PageProps<"/lich-cho/ghi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Own searchParams={searchParams as Promise<{ ngay?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
