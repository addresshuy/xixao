import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { dealOther, dealOwed, dealTitle } from "@/lib/deal";
import { loadDeal } from "@/lib/deal-load";
import { formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { PayForm } from "./pay-form";

async function Pay({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const d = await loadDeal(supabase, (await params).id, userId);
  if (!d) notFound();
  if (d.status !== "accepted" && d.status !== "done") redirect(`/cho/don/${d.id}`);
  const o = dealOther(d, userId);
  // Tiền đã ghi mà người bán chưa bấm cũng trừ ra, để khỏi ghi hai lần
  const waiting = d.payments.filter((p) => !p.confirmed_at && !p.rejected_at).reduce((s, p) => s + Number(p.amount), 0);
  const owed = Math.max(0, dealOwed(d) - waiting);
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={`/cho/don/${d.id}`} className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Đơn {o.buying ? "mua" : "bán"}</Link>
      <h1 className="text-3xl font-extrabold text-brand">{o.buying ? "Ghi tiền đã trả" : "Ghi đã nhận tiền"}</h1>
      <p className="text-stone-600">
        Tiền {dealTitle(d)}, {o.buying ? "trả" : "nhận của"} {o.name}. {d.final_amount != null || d.status === "done" ? "Còn thiếu" : "Tạm tính còn"} {formatVND(owed)}{waiting ? `, đã trừ ${formatVND(waiting)} đang chờ xác nhận` : ""}.
      </p>
      <PayForm offerId={d.id} owed={owed} buying={o.buying} otherName={o.name} solo={!d.farmer_id} today={todayVN()} />
    </div>
  );
}

export default function PayPage({ params }: PageProps<"/cho/don/[id]/tra">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Pay params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
