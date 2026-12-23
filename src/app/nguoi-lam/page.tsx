import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FilterChips } from "@/components/filter-chips";
import { Loading } from "@/components/loading";
import { WORKER_COLUMNS, WorkerCard, type Worker } from "@/components/worker-card";
import { SKILLS } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { activeMood, isLooking } from "@/lib/moods";
import { getCurrentProfile } from "@/lib/supabase/server";

/** Đang rảnh lên trước, chưa đặt trạng thái ở giữa, đang bận xuống cuối. */
const group = (w: Worker) => {
  const m = activeMood(w);
  return isLooking(m) ? 0 : m ? 2 : 1;
};

/** Chủ ruộng tìm người làm gần mình: trạng thái, sao, kinh nghiệm, sở trường. */
async function WorkersContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");

  const { loai } = await searchParams;
  const skill = SKILLS.some((s) => s.value === loai) ? loai! : null;

  let query = supabase
    .from("profiles")
    .select(WORKER_COLUMNS)
    .eq("role", "worker")
    .eq("is_banned", false)
    .not("full_name", "is", null)
    .limit(200);
  if (skill) query = query.contains("skills", [skill]);

  const { data, error } = await query;
  // Được ≥ 3 nhà biết thì coi như có người bảo lãnh, xếp trên người lạ
  const vouched = (r: { item: Worker }) => Number((r.item.vouch_count ?? 0) >= 3);
  const expertFirst = (r: { item: Worker; km: number | null }) => Number(!!r.item.expert && (r.km == null || r.km <= 30));
  const ranked = rankByProximity(profile, (data ?? []) as Worker[])
    .map((r, i) => ({ ...r, i }))
    // Đang tìm việc trước; trong cùng nhóm, Nông dân giỏi ở gần (≤ 30 km) lên trước, rồi người được nhiều nhà biết
    .sort((a, b) => group(a.item) - group(b.item) || expertFirst(b) - expertFirst(a) || vouched(b) - vouched(a) || a.i - b.i);
  const free = ranked.filter((r) => group(r.item) === 0).length;

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/cua-toi" className="back"><Ico e="←" /> Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Người làm gần bạn</h1>
        {ranked.length > 0 && (
          <p className="mt-1 text-stone-600">
            {free > 0 ? `${free} người đang rảnh, xếp lên trước.` : "Chưa ai báo đang rảnh, bạn cứ gọi hỏi thử."}
          </p>
        )}
      </div>
      <FilterChips basePath="/nguoi-lam" param="loai" active={skill} options={SKILLS} />

      {error && <p className="text-red-700">Chưa tải được danh sách. Bạn thử lại nhé.</p>}
      {ranked.length === 0 && !error && (
        <p className="rounded-2xl bg-white p-6 text-center text-stone-600">
          Chưa có người làm nào{skill ? " biết việc này" : ""} quanh bạn.
        </p>
      )}

      {ranked.map(({ item, km, sameCommune }) => (
        <WorkerCard key={item.id} worker={item} distance={formatDistance(km, sameCommune)} />
      ))}
    </div>
  );
}

export default function WorkersPage({ searchParams }: PageProps<"/nguoi-lam">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <WorkersContent searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
