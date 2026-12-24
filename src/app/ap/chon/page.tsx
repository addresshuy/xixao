import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { HamletPicker } from "./hamlet-picker";

/** "Nhà mình ở ấp nào?": hỏi một lần. Ấp là nền cho tin trong ấp, đổi công, bà con biết nhà. */
async function ChooseContent({ searchParams }: { searchParams: Promise<{ ve?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { ve } = await searchParams;

  if (!profile!.commune?.trim()) {
    return (
      <div className="flex flex-col gap-4 pt-4">
        <h1 className="text-3xl font-extrabold text-brand">Nhà mình ở ấp nào?</h1>
        <p className="text-lg">Bạn điền xã trong hồ sơ trước, rồi chọn ấp nhé.</p>
        <Link href="/ho-so" className="btn-primary">Mở hồ sơ</Link>
      </div>
    );
  }
  const { data } = await supabase.rpc("hamlets_near_me");
  const hamlets = ((data ?? []) as { id: string; name: string; homes: number }[]).map((h) => ({ ...h, homes: Number(h.homes) }));
  // Đi từ link mời của hàng xóm: chọn sẵn ấp đó
  const invited = (await cookies()).get("xx-ap")?.value ?? null;
  const current = profile!.hamlet_id ?? (hamlets.some((h) => h.id === invited) ? invited : null);

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href={profile!.hamlet_id ? `/ap/${profile!.hamlet_id}` : "/trang-chu"} className="back"><Ico e="←" /> Quay lại</Link>
        <h1 className="mt-2 text-3xl leading-tight font-extrabold text-brand">Nhà mình ở ấp nào?</h1>
        <p className="mt-1 text-stone-600">
          Xã {profile!.commune}
          {profile!.district ? `, ${profile!.district}` : ""}. Chọn ấp để thấy việc, tin và bà con trong ấp mình.
        </p>
      </div>
      <HamletPicker hamlets={hamlets} current={current} back={ve?.startsWith("/") ? ve : null} />
    </div>
  );
}

export default function ChooseHamletPage({ searchParams }: PageProps<"/ap/chon">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <ChooseContent searchParams={searchParams as Promise<{ ve?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
