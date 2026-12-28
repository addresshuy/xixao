import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { addDays, lowerFirst, todayVN } from "@/lib/constants";
import { buyerHasTruck, dealOther, dealTitle } from "@/lib/deal";
import { loadDeal } from "@/lib/deal-load";
import { getCurrentProfile } from "@/lib/supabase/server";
import { DealForm } from "./deal-form";

type Search = { tin?: string; can?: string; voi?: string; don?: string; ngoai?: string };
const ID = /^[0-9a-f-]{36}$/;

function Frame({ back, backText, title, lead, children }: { back: string; backText: string; title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={back} className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> {backText}</Link>
      <h1 className="text-3xl font-extrabold text-brand">{title}</h1>
      <p className="text-stone-600">{lead}</p>
      {children}
    </div>
  );
}

/** Ghi giá đã chốt (từ tin bán ?tin=, tin cần mua ?can=), sửa đơn (?don=), hoặc ghi lô mua ngoài app (?ngoai=1). */
async function Record({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const sp = await searchParams;
  const today = todayVN();

  if (sp.don) {
    const d = await loadDeal(supabase, sp.don, userId);
    if (!d || d.status !== "accepted" || d.weigh_state) redirect(d ? `/cho/don/${d.id}` : "/cho/cua-toi");
    const o = dealOther(d, userId);
    return (
      <Frame back={`/cho/don/${d.id}`} backText="Quay lại" title="Sửa giá, ngày cân" lead={`${dealTitle(d)}, ${o.buying ? "mua của" : "bán cho"} ${o.name}.${o.id ? " Sửa xong bên kia phải bấm Đúng rồi." : ""}`}>
        <DealForm mode="sua" ids={{ offer_id: d.id }} buying={o.buying} otherName={o.name} today={today} min={addDays(today, -60)} price={d.price_per_kg} qtyKg={Number(d.quantity_kg)} date={d.pickup_date} truck={d.truck ?? (buyerHasTruck(d.buyer) ? "buyer" : "farmer")} />
      </Frame>
    );
  }

  if (sp.ngoai) {
    if (profile?.role !== "buyer") redirect("/cho/cua-toi");
    return (
      <Frame back="/cho/cua-toi" backText="Đơn mua" title="Ghi lô mua ngoài app" lead="Mua của người quen, gặp ngoài ruộng thì ghi vô đây để cân, tính tiền và nhớ nợ. Chỉ mình bạn thấy.">
        <DealForm mode="ngoai" ids={{}} buying otherName="" today={today} min={addDays(today, -60)} price={null} qtyKg={null} date={today} truck={buyerHasTruck(profile) ? "buyer" : null} />
      </Frame>
    );
  }

  const id = sp.tin ?? sp.can ?? "";
  if (!ID.test(id) || !ID.test(sp.voi ?? "") || sp.voi === userId) redirect("/cho/cua-toi");
  const { data: other } = await supabase.from("profiles").select("id, full_name, vehicles, haul_on, buy_truck").eq("id", sp.voi!).maybeSingle();
  if (!other) redirect("/cho/cua-toi");
  const back = sp.tin ? `/cho/${id}` : `/cho/can-mua/${id}`;
  let row: { truck?: "buyer" | "farmer" | null; owner: string; label: string; price: number | null; qty: number; from: string } | null = null;
  if (sp.tin) {
    const { data: l } = await supabase.from("produce_listings").select("owner_id, crop_label, variety, price_per_kg, quantity_kg, ready_from").eq("id", id).maybeSingle();
    if (l) row = { owner: l.owner_id, label: [l.crop_label, l.variety].filter(Boolean).join(" "), price: l.price_per_kg, qty: Number(l.quantity_kg), from: l.ready_from };
  } else {
    const { data: r } = await supabase.from("buy_requests").select("buyer_id, crop_label, variety, price_max, price_min, quantity_kg, need_from, truck").eq("id", id).maybeSingle();
    if (r) row = { truck: r.truck, owner: r.buyer_id, label: [r.crop_label, r.variety].filter(Boolean).join(" "), price: r.price_max ?? r.price_min, qty: Number(r.quantity_kg), from: r.need_from };
  }
  if (!row || (row.owner !== userId && row.owner !== sp.voi)) redirect("/cho/cua-toi");
  // Tin bán: chủ tin là bên bán. Tin cần mua: chủ tin là bên mua.
  const buying = sp.tin ? row.owner !== userId : row.owner === userId;
  const buyer = buying ? profile : other;
  const name = other.full_name ?? (buying ? "chủ ruộng" : "thương lái");
  return (
    <Frame back={back} backText="Quay lại" title="Ghi giá đã chốt" lead={`${buying ? "Mua" : "Bán"} ${lowerFirst(row.label)} ${buying ? "của" : "cho"} ${name}. App điền sẵn theo tin ${sp.tin ? "bán" : "cần mua"}, khác thì sửa.`}>
      <DealForm mode="moi" ids={sp.tin ? { listing_id: id, other_id: other.id } : { request_id: id, other_id: other.id }} buying={buying} otherName={name} today={today} min={today} price={row.price} qtyKg={row.qty} date={row.from > today ? row.from : addDays(today, 1)} truck={row.truck ?? (buyerHasTruck(buyer) ? "buyer" : "farmer")} />
    </Frame>
  );
}

export default function RecordPage({ searchParams }: PageProps<"/cho/chot">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Record searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </>
  );
}
