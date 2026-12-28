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
import { getCurrentProfile } from "@/lib/supabase/server";
import { RequestForm } from "./request-form";

async function NewRequestContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "buyer") redirect("/cho/can-mua");
  const crops = (profile.buy_crops ?? []) as string[];
  // Từ trang 1 nông sản: điền sẵn loại (loại ngoài lịch mùa vụ → "Loại khác" + tên)
  const loai = cropFromParam((await searchParams).loai ?? "").slice(0, 40);
  const pre = loai ? (findCrop(loai) ? { crop: loai, other: null } : { crop: "khac", other: marketCropInfo(loai).label }) : null;
  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href={pre ? `/cho/loai/${encodeURIComponent(loai)}` : "/cho/can-mua"} className="back"><Ico e="←" /> Chợ</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">Đăng tin cần mua</h1>
        <p className="mt-1 text-stone-600">Chủ ruộng gần đó đang trồng loại này sẽ được báo, họ bấm “Tôi có hàng” để gửi giá cho bạn.</p>
      </div>
      <RequestForm
        today={todayVN()}
        commune={profile.commune ?? ""}
        lat={profile.lat}
        lng={profile.lng}
        radius={profile.buy_radius_km ?? 30}
        defaultCrop={pre?.crop ?? (crops.length === 1 ? crops[0] : null)}
        defaultOther={pre?.other ?? null}
        daily={isRetail(profile.buy_kind)}
        truck={profile.buy_truck == null && !buyerHasTruck(profile) ? null : buyerHasTruck(profile) ? "buyer" : "farmer"}
        receive={{ place: profile.receive_place ?? "", hours: profile.receive_hours ?? "" }}
      />
    </div>
  );
}

export default function NewRequestPage({ searchParams }: PageProps<"/cho/can-mua/moi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewRequestContent searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
