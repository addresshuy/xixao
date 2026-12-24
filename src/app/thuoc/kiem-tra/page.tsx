import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Ico } from "@/components/ico";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { LabelChecker } from "./label-checker";

async function Content({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { loai } = await searchParams;
  return <LabelChecker today={todayVN()} init={loai === "phan" ? "phan" : "thuoc"} />;
}

export default function CheckPage({ searchParams }: PageProps<"/thuoc/kiem-tra">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/thuoc" className="back"><Ico e="←" /> Thuốc & phân</Link>
        <h1 className="mt-1 text-3xl font-bold text-brand">Kiểm tra trước khi mua</h1>
        <p className="text-stone-600">Đứng ở tiệm, chụp gói thuốc hay bao phân, app coi giúp chỗ nào cần hỏi lại.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <Link href="/thuoc/nghi-gia" className="btn-line w-full"><Ico e="🚨" /> Tôi nghi mua nhầm hàng giả</Link>
      <section className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-4">
        <h2 className="text-xl font-bold">4 điều nhớ khi mua</h2>
        <ol className="flex list-decimal flex-col gap-1 pl-6">
          <li>Gói, chai còn nguyên niêm phong.</li>
          <li>Có số đăng ký, ngày sản xuất, hạn dùng.</li>
          <li>Xin hóa đơn ghi rõ tên hàng, số lô.</li>
          <li>Giữ vỏ và hóa đơn tới khi thu hoạch.</li>
        </ol>
      </section>
      <AppNav />
    </div>
  );
}
