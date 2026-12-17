import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { RequestForm } from "./request-form";

async function NewRequestContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "buyer") redirect("/cho/can-mua");
  const crops = (profile.buy_crops ?? []) as string[];
  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/cho/can-mua" className="back text-brand underline">← Chợ</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">Đăng tin cần mua</h1>
        <p className="mt-1 text-stone-600">Chủ ruộng gần đó đang trồng loại này sẽ được báo, họ bấm “Tôi có hàng” để gửi giá cho bạn.</p>
      </div>
      <RequestForm
        today={todayVN()}
        commune={profile.commune ?? ""}
        lat={profile.lat}
        lng={profile.lng}
        radius={profile.buy_radius_km ?? 30}
        defaultCrop={crops.length === 1 ? crops[0] : null}
      />
    </div>
  );
}

export default function NewRequestPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewRequestContent />
      </Suspense>
      <AppNav />
    </>
  );
}
