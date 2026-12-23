import { ArrowLeft, Check, Star, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { formatDateFull } from "@/lib/constants";
import { tripTitle } from "@/lib/haul";
import { loadTrips } from "@/lib/lich-cho";
import { lunarShort } from "@/lib/lunar";
import { formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { DoneForm } from "./done-form";

const nghin = (n: number) => (n ? String(n / 1000).replace(".", ",") : "");

/** Giao xong một chuyến: nhận tiền chưa, tốn bao nhiêu, còn lời bao nhiêu. */
async function Done({ searchParams }: { searchParams: Promise<{ chuyen?: string; rieng?: string; ghi?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const sp = await searchParams;
  const id = sp.chuyen ?? sp.rieng;
  const e = (await loadTrips(supabase, userId, "2000-01-01", "2999-12-31")).find((x) => x.id === id && x.kind === (sp.chuyen ? "app" : "own"));
  if (!e || (e.state !== "booked" && e.state !== "done")) redirect("/lich-cho");
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/lich-cho" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Lịch chở</Link>
      <h1 className="text-3xl font-extrabold text-brand">Đã giao xong</h1>
      {sp.ghi && <p className="rounded-2xl bg-mint p-4 font-semibold text-brand-dark" role="status"><Check aria-hidden className="inline h-6 w-6" /> Đã ghi vào sổ.</p>}
      <section className="card flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint text-brand" aria-hidden><Truck className="h-8 w-8" /></span>
          <div>
            <p className="text-lg leading-tight font-bold">{tripTitle({ goods: e.goods, quantity_kg: e.kg })}</p>
            {e.who && <p className="font-semibold text-brand-dark">Chở cho {e.who}</p>}
            <p className="text-stone-600">{formatDateFull(e.date)}, {lunarShort(e.date)}</p>
          </div>
        </div>
        {e.amount != null && <p className="flex items-baseline justify-between"><span className="text-stone-600">Tiền chở</span><b className="text-2xl text-brand-dark">{formatVND(e.amount)}</b></p>}
      </section>
      <DoneForm key={`${e.state}${e.paid}`} kind={e.kind} id={e.id} amount={e.amount} fuel={nghin(e.fuel)} helper={nghin(e.helper)} paid={e.state === "done" ? (e.paid ? "1" : "0") : null} />
      {e.state === "done" && (
        <>
          {e.kind === "app" && <Link href={`/xe-cho/${e.id}`} className="btn-soft"><Star aria-hidden className="h-6 w-6" /> Chấm sao {e.who ?? "chủ hàng"}</Link>}
          <Link href="/lich-cho/thu-chi" className="btn-line"><Wallet aria-hidden className="h-6 w-6" /> Xem thu chi chở hàng</Link>
        </>
      )}
    </div>
  );
}

export default function TripDonePage({ searchParams }: PageProps<"/lich-cho/xong">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Done searchParams={searchParams as Promise<{ chuyen?: string; rieng?: string; ghi?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
