import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { acceptInvite } from "../actions";

/** Con bấm link mời: đồng ý vào Nhà mình. */
async function Join({ searchParams }: { searchParams: Promise<{ ma?: string }> }) {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { ma } = await searchParams;
  const code = ma && /^[a-z0-9]{10}$/.test(ma) ? ma : ((await cookies()).get("xx-nha")?.value ?? null);
  if (!code) redirect("/nha-minh");
  return (
    <form action={acceptInvite} className="flex flex-col gap-4 rounded-3xl bg-mint p-5">
      <input type="hidden" name="ma" value={code} />
      <p className="text-5xl" aria-hidden><Ico e="🏡" /></p>
      <p className="text-xl font-bold">Người nhà mời bạn xem ruộng nhà</p>
      <p className="text-stone-700">Bạn sẽ thấy ruộng nhà đang tới đâu, còn mấy ngày thu, sâu bệnh gần nhà, chi phí mùa này. Ba mẹ quyết định bạn chỉ xem hay được sửa.</p>
      <button className="min-h-14 rounded-2xl bg-brand text-lg font-bold text-white">Đồng ý, cho tôi xem</button>
      <Link href="/trang-chu" className="text-center text-stone-600 underline">Để sau</Link>
    </form>
  );
}

export default function JoinPage({ searchParams }: PageProps<"/nha-minh/vao">) {
  return (
    <div className="flex flex-col gap-4 pt-6">
      <Suspense fallback={<Loading />}>
        <Join searchParams={searchParams as Promise<{ ma?: string }>} />
      </Suspense>
    </div>
  );
}
