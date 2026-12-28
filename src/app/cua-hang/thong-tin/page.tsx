import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { formatDateVN, todayVN } from "@/lib/constants";
import { requireDealer } from "../guard";
import { LicenseForm, ShopForm } from "./forms";

async function Info() {
  const { supabase, userId } = await requireDealer();
  const [{ data: shop }, { data: papers }] = await Promise.all([
    supabase.from("shops").select("address, hours, delivers, credit, licensed_until").eq("owner_id", userId).maybeSingle(),
    supabase.from("shop_papers").select("state, license_no, license_until, reason").eq("owner_id", userId).maybeSingle(),
  ]);
  const today = todayVN();
  const valid = !!shop?.licensed_until && shop.licensed_until >= today;
  const state = papers?.state ?? "chua";
  return (
    <>
      <ShopForm shop={shop} />
      <section id="giay" className="flex scroll-mt-4 flex-col gap-3" data-testid="license">
        <h2 className="text-xl font-bold">Giấy đủ điều kiện buôn bán thuốc bảo vệ thực vật</h2>
        <p>Chỉ cần khi bạn bán thuốc. Phân bón, nông cụ, đồ bảo hộ thì không cần gửi giấy ở đây. Ảnh giấy chỉ bạn và quản trị viên xem được.</p>
        {valid && <p className="rounded-2xl bg-mint p-4 font-semibold text-brand-dark"><Ico e="✅" /> Giấy đã được duyệt, hạn tới {formatDateVN(shop!.licensed_until!).toLowerCase()}.</p>}
        {state === "cho" && <p className="rounded-2xl bg-amber-50 p-4 text-amber-950">Đã gửi giấy số {papers!.license_no}. Đang chờ quản trị viên coi.</p>}
        {state === "khong" && <p className="rounded-2xl bg-red-50 p-4 text-red-900"><b>Giấy chưa được duyệt.</b> {papers!.reason ?? "Bạn chụp lại cho rõ rồi gửi lại nhé."}</p>}
        {valid || state === "cho" ? (
          <details>
            <summary className="cursor-pointer py-2 font-semibold text-brand underline">Gửi giấy khác</summary>
            <div className="mt-2"><LicenseForm key={state} today={today} no={null} /></div>
          </details>
        ) : (
          <LicenseForm key={state} today={today} no={papers?.license_no ?? null} />
        )}
      </section>
    </>
  );
}

export default function ShopInfoPage() {
  return (
    <div className="flex flex-col gap-5 pt-4">
      <Link href="/cua-hang" className="back"><Ico e="←" /> Cửa hàng</Link>
      <h1 className="text-3xl font-extrabold text-brand">Thông tin cửa hàng</h1>
      <Suspense fallback={<Loading />}>
        <Info />
      </Suspense>
      <AppNav />
    </div>
  );
}
