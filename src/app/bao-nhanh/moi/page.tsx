import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { alertKind } from "@/lib/alerts";
import { nextStepFor } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { AlertForm } from "./alert-form";

async function NewAlert({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { loai } = await searchParams;
  // Cây đang trồng (nếu chỉ 1 loại) chọn sẵn cho báo sâu bệnh
  const { data: plots } = await supabase.from("plots").select("crop").eq("owner_id", userId).eq("status", "growing").neq("crop", "khac");
  const crops = [...new Set((plots ?? []).map((p) => p.crop))];
  return <AlertForm preset={loai && alertKind(loai) ? loai : null} defaultCrop={crops.length === 1 ? crops[0] : null} />;
}

export default function NewAlertPage({ searchParams }: PageProps<"/bao-nhanh/moi">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/bao-nhanh" className="back"><Ico e="←" /> Báo nhanh quanh xóm</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-red-700">Báo nhanh cho bà con</h1>
      </div>
      <Suspense fallback={<Loading />}>
        <NewAlert searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
