import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { buyerHasTruck } from "@/lib/deal";
import { isRetail } from "@/lib/retail";
import { todayVN } from "@/lib/constants";
import { findCrop } from "@/lib/crops";
import { marketCropInfo } from "@/lib/market-crops";
import { cropFromParam } from "@/lib/prices";
import { REQUEST_COLUMNS, type BuyRequest } from "@/lib/market";
import { getCurrentProfile } from "@/lib/supabase/server";
import { RequestForm } from "./request-form";

async function NewRequestContent({ searchParams }: { searchParams: Promise<{ loai?: string; sua?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "buyer") redirect("/cho/thu-mua");
  if (!profile.buy_kind) redirect("/ho-so/noi-nhan");
  const sp = await searchParams;
  let old: BuyRequest | null = null;
  if (/^[0-9a-f-]{36}$/.test(sp.sua ?? "")) {
    const { data } = await supabase.from("buy_requests").select(REQUEST_COLUMNS).eq("id", sp.sua!).eq("buyer_id", userId).maybeSingle();
    old = data as unknown as BuyRequest | null;
  }
  const crops = (profile.buy_crops ?? []) as string[];
  // Từ trang 1 nông sản: điền sẵn loại (loại ngoài lịch mùa vụ → "Loại khác" + tên)
  const loai = cropFromParam(sp.loai ?? "").slice(0, 40);
  const pre = loai ? (findCrop(loai) ? { crop: loai, other: null } : { crop: "khac", other: marketCropInfo(loai).label }) : null;
  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/thu-mua" className="back"><Ico e="←" /> Quầy thu mua</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">{old ? "Sửa loại cần mua" : "Thêm loại cần mua"}</h1>
        <p className="mt-1 text-stone-600">Loại này hiện trên bảng giá thu mua của bạn. Chủ ruộng đang trồng loại đó gần bạn được báo để chào hàng.</p>
      </div>
      <RequestForm
        key={old?.id ?? "moi"}
        today={todayVN()}
        defaultCrop={pre?.crop ?? (crops.length === 1 ? crops[0] : null)}
        defaultOther={pre?.other ?? null}
        daily={isRetail(profile.buy_kind)}
        truck={profile.buy_truck == null && !buyerHasTruck(profile) ? null : buyerHasTruck(profile) ? "buyer" : "farmer"}
        old={old}
      />
    </div>
  );
}

export default function NewRequestPage({ searchParams }: PageProps<"/cho/can-mua/moi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewRequestContent searchParams={searchParams as Promise<{ loai?: string; sua?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
