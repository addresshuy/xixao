import Link from "next/link";
import { TileSheet } from "@/components/tile-sheet";
import { WorkerCard, type Worker } from "@/components/worker-card";
import { isLooking, type activeMood } from "@/lib/moods";
import { formatRating } from "@/lib/specialties";
import { todayVN } from "@/lib/constants";
import type { createClient } from "@/lib/supabase/server";
import { MoodCard } from "./mood-card";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Đầu trang người lao động: trạng thái tìm việc, sao, hồ sơ; và thẻ "chủ ruộng thấy bạn như vầy". */
export async function WorkerOverview({ supabase, me, mood }: { supabase: Supabase; me: Worker; mood: ReturnType<typeof activeMood> }) {
  const { data: ratings } = await supabase
    .from("ratings")
    .select("stars, comment, created_at, who:profiles!ratings_from_id_fkey(full_name)")
    .eq("to_id", me.id)
    .order("created_at", { ascending: false })
    .limit(20);
  const list = (ratings ?? []) as unknown as { stars: number; comment: string | null; created_at: string; who: { full_name: string | null } | null }[];
  const rating = formatRating(me.rating_avg, me.rating_count);
  const { data: appRows } = await supabase
    .from("applications")
    .select("status, job:jobs(status, work_date)")
    .eq("worker_id", me.id)
    .in("status", ["pending", "chosen"]);
  const today = todayVN();
  const apps = ((appRows ?? []) as unknown as { status: string; job: { status: string; work_date: string } | null }[]).filter(
    (a) => a.job && a.job.status !== "done" && a.job.work_date >= today,
  );
  const chosenN = apps.filter((a) => a.status === "chosen").length;
  const waitN = apps.filter((a) => a.status === "pending" && a.job!.status === "open").length;
  const looking = isLooking(mood);

  return (
    <>
      <nav aria-label="Trạng thái, đánh giá, hồ sơ" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        <TileSheet
          variant="chip"
          icon={mood?.icon ?? "🙂"}
          label="Trạng thái"
          value={mood ? (looking ? "Đang rảnh" : "Đang bận") : undefined}
          title="Trạng thái tìm việc"
        >
          <MoodCard mood={mood} role="worker" />
        </TileSheet>
        <TileSheet variant="chip" icon="⭐" label="Đánh giá" value={rating ? rating.replace("⭐ ", "") : undefined} title="Chủ ruộng chấm sao bạn">
          {list.length === 0 ? (
            <p className="rounded-2xl bg-white p-4">Làm xong việc, chủ ruộng sẽ chấm sao cho bạn ở đây. Làm kỹ, đúng giờ là được nhiều sao.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.map((r, i) => (
                <li key={i} className="rounded-2xl bg-white p-3">
                  <p className="text-xl" aria-label={`${r.stars} sao`}>{"⭐".repeat(r.stars)}</p>
                  <p className="text-stone-600">{r.who?.full_name ?? "Chủ ruộng"}</p>
                  {r.comment && <p>“{r.comment}”</p>}
                </li>
              ))}
            </ul>
          )}
        </TileSheet>
        <Link href="/ho-so" className="chip">
          <span className="chip-icon" aria-hidden>🧰</span>
          <span className="whitespace-nowrap">
            {me.experience_years != null ? <b className="font-extrabold">{me.experience_years} năm</b> : "Thêm"} <span className="font-medium text-stone-600">kinh nghiệm</span>
          </span>
        </Link>
      </nav>

      {chosenN > 0 ? (
        <Link href="/viec-toi-nhan" className="btn-primary">
          🎉 Bạn được chọn cho {chosenN} việc · xem ngay
        </Link>
      ) : waitN > 0 ? (
        <Link href="/viec-toi-nhan" className="btn-soft">
          ⏳ {waitN} việc đang chờ chủ ruộng chọn
        </Link>
      ) : null}

      {!mood && (
        <p className="rounded-2xl bg-mint p-4 text-brand-dark">
          👆 Chạm <b>Trạng thái</b> để báo bạn đang rảnh. Người đang rảnh được xếp lên đầu khi chủ ruộng tìm người.
        </p>
      )}

      <details className="rounded-2xl bg-stone-50 p-3">
        <summary className="cursor-pointer font-semibold text-brand">👀 Chủ ruộng thấy bạn như vầy</summary>
        <div className="mt-3">
          <WorkerCard worker={me} contact={false} />
          {me.specialties.length === 0 && (
            <Link href="/ho-so" className="mt-2 block text-green-800 underline">
              + Thêm sở trường (lặt rau nhanh, chạy máy cày kỹ...) để được gọi nhiều hơn
            </Link>
          )}
        </div>
      </details>
    </>
  );
}
