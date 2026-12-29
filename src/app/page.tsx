import { Ico } from "@/components/ico";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { nextStepFor } from "@/lib/constants";

async function HomeContent() {
  const { userId, profile } = await getCurrentProfile();
  if (userId) redirect(nextStepFor(profile));

  return (
    <div className="flex flex-1 flex-col justify-between gap-8">
      <div className="pt-10">
        <div className="mb-4 flex items-end justify-center gap-2 rounded-3xl bg-gradient-to-b from-sky-100 to-mint px-4 pt-4" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nhan-vat/nong-dan-nam.webp" alt="" className="h-44 w-auto" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nhan-vat/nong-dan-nu.webp" alt="" className="h-44 w-auto" />
        </div>
        <h1 className="text-4xl font-extrabold text-brand"><Ico e="🌾" /> Xì Xào</h1>
        <p className="mt-3 text-xl">
          Việc làm, bán nông sản, hỏi han bà con <b>gần nhà</b>.
        </p>
        <ul className="mt-8 space-y-4 text-lg">
          <li><Ico e="🌾" /> Chủ ruộng đăng việc trong 1 phút, nhắc lịch bón phân, thu hoạch</li>
          <li><Ico e="🧑‍🌾" /> Người lao động có việc đều quanh xã</li>
          <li><Ico e="🚜" /> Đội máy gặt, drone có thêm khách</li>
          <li><Ico e="🧺" /> Bán nông sản thẳng cho chợ, siêu thị, bách hoá, xem giá quanh đây</li>
        </ul>
      </div>
      <div className="flex flex-col gap-3">
        <Link href="/dang-nhap" className="btn-primary text-center">
          Bắt đầu bằng số điện thoại
        </Link>
        <Link href="/cai-app" className="btn-line text-center"><Ico e="📲" /> Cách cài app lên điện thoại</Link>
        <p className="text-center text-sm text-stone-600">
          <Link href="/dieu-khoan" className="underline">Điều khoản</Link>, <Link href="/chinh-sach" className="underline">Quyền riêng tư</Link>
        </p>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeContent />
    </Suspense>
  );
}
