import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { getCurrentProfile } from "@/lib/supabase/server";
import { loadHamlet } from "@/lib/xom";
import { GroupForm } from "./group-form";

async function NewGroupContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const hamlet = await loadHamlet(supabase, profile?.hamlet_id);
  if (!hamlet) redirect("/ap/chon?ve=/van-cong/nhom/moi");
  const { data } = await supabase.from("profiles").select("id, full_name").eq("hamlet_id", hamlet.id).eq("is_banned", false).neq("id", userId).in("role", ["farmer", "worker", "service"]).not("full_name", "is", null).order("full_name").limit(200);
  return (
    <div className="flex flex-col gap-4 pt-1">
      <div>
        <Link href="/van-cong" className="back text-brand underline">‹ Sổ vần công</Link>
        <h1 className="mt-1 text-3xl font-extrabold text-brand">Lập nhóm vần công</h1>
        <p className="text-stone-600">Vài nhà trong {hamlet.name} xoay vòng làm ruộng từng nhà. Mỗi nhà chọn ngày ruộng mình sẵn sàng.</p>
      </div>
      <GroupForm people={(data ?? []).map((p) => ({ id: p.id as string, name: (p.full_name as string) ?? "Bà con" }))} />
    </div>
  );
}

export default function NewGroupPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewGroupContent />
      </Suspense>
      <AppNav />
    </>
  );
}
