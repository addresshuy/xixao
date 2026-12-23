import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { findCrop, OTHER_CROP } from "@/lib/crops";
import { POST_KINDS } from "@/lib/feed";
import { findPest } from "@/lib/pests";
import { getCurrentProfile } from "@/lib/supabase/server";
import { PostForm } from "./post-form";

type Search = { loai?: string; cay?: string; benh?: string };

/** Viết bài. ?loai=hoi&cay=lua&benh=dao-on thì chọn sẵn (bấm từ trang sâu bệnh). */
async function NewPostContent({ searchParams }: { searchParams: Promise<Search> }) {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const sp = await searchParams;
  const kind = POST_KINDS.some((k) => k.value === sp.loai) ? sp.loai! : "hoi";
  const crop = sp.cay && (findCrop(sp.cay) || sp.cay === OTHER_CROP) ? sp.cay : "";
  const pest = crop && sp.benh && findPest(crop, sp.benh) ? sp.benh : "";
  return <PostForm kind={kind} crop={crop} pest={pest} />;
}

export default function NewPostPage({ searchParams }: PageProps<"/bang-tin/dang">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/bang-tin" className="back"><Ico e="←" /> Bảng tin xóm</Link>
        <h1 className="mt-2 text-3xl font-bold text-brand"><Ico e="✏" /> Viết bài</h1>
      </div>
      <Suspense fallback={<Loading />}>
        <NewPostContent searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
