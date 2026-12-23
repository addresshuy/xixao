import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { dealItem, dealOther, dealTitle } from "@/lib/deal";
import { loadDeal } from "@/lib/deal-load";
import { loadWeighs } from "@/lib/weigh-load";
import { getCurrentProfile } from "@/lib/supabase/server";
import { WeighBoard } from "./weigh-board";

async function Weigh({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const d = await loadDeal(supabase, (await params).id, userId);
  if (!d) notFound();
  if (d.status !== "accepted" || (d.weigh_state && d.weigh_state !== "dang")) redirect(`/cho/don/${d.id}`);
  const { list, log } = await loadWeighs(supabase, d.id);
  const o = dealOther(d, userId);
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/cho/don/${d.id}`} className="back shrink-0"><ArrowLeft aria-hidden className="h-6 w-6" /> Đơn {o.buying ? "mua" : "bán"}</Link>
        <p className="text-right leading-tight font-semibold text-stone-700">{dealTitle(d)}, {o.name}</p>
      </div>
      <WeighBoard
        offerId={d.id}
        initial={list.filter((w) => !w.removed).map((w) => ({ id: w.id, pos: w.pos, kg: Number(w.kg), bags: w.bags, gross: w.gross_kg, tare: w.tare_kg }))}
        initialMode={d.weigh_mode}
        price={d.price_per_kg}
        otherName={o.name}
        hasOther={!!d.farmer_id}
        itemName={dealTitle(d)}
        defaultTare={d.weighed_kg != null ? d.tare_per : dealItem(d).crop === "lua" ? 10 : null}
        edits={log.length}
      />
    </div>
  );
}

export default function WeighPage({ params }: PageProps<"/cho/don/[id]/can">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Weigh params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
