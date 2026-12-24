import { Ico } from "@/components/ico";
import Link from "next/link";
import { TileSheet } from "@/components/tile-sheet";
import { Ledger } from "@/components/ledger/ledger";
import { WorkerCard, type Worker } from "@/components/worker-card";
import type { activeMood } from "@/lib/moods";
import { formatRating } from "@/lib/specialties";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Phần riêng người lao động, đội máy: thu chi tháng này (tiền công tự cộng + khoản tự ghi), sao, kinh nghiệm; và thẻ "chủ ruộng thấy bạn như vầy". Trạng thái đổi ở ảnh đại diện. */
export async function WorkerOverview({ supabase, me, mood, role = "worker" }: { supabase: Supabase; me: Worker; mood: ReturnType<typeof activeMood>; role?: string }) {
  const { data: ratings } = await supabase
    .from("ratings")
    .select("stars, comment, created_at, who:profiles!ratings_from_id_fkey(full_name)")
    .eq("to_id", me.id)
    .order("created_at", { ascending: false })
    .limit(20);
  const list = (ratings ?? []) as unknown as { stars: number; comment: string | null; created_at: string; who: { full_name: string | null } | null }[];
  const rating = formatRating(me.rating_avg, me.rating_count);
  return (
    <>
      <nav aria-label="Thu chi, đánh giá, kinh nghiệm" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        <Ledger supabase={supabase} userId={me.id} role={role} />
        <TileSheet variant="chip" icon="⭐" label="Đánh giá" value={rating ? rating : undefined} title="Chủ ruộng chấm sao bạn">
          {list.length === 0 ? (
            <p className="rounded-2xl bg-white p-4">Làm xong việc, chủ ruộng sẽ chấm sao cho bạn ở đây. Làm kỹ, đúng giờ là được nhiều sao.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.map((r, i) => (
                <li key={i} className="rounded-2xl bg-white p-3">
                  <p className="text-xl" aria-label={`${r.stars} sao`}>{Array.from({ length: r.stars }, (_, k) => <Ico key={k} e="⭐" />)}</p>
                  <p className="text-stone-600">{r.who?.full_name ?? "Chủ ruộng"}</p>
                  {r.comment && <p>“{r.comment}”</p>}
                </li>
              ))}
            </ul>
          )}
        </TileSheet>
        <Link href="/ho-so" className="chip">
          <span className="chip-icon" aria-hidden><Ico e="🧰" /></span>
          <span className="whitespace-nowrap">
            {me.experience_years != null ? <b className="font-extrabold">{me.experience_years} năm</b> : "Thêm"} <span className="font-medium text-stone-600">kinh nghiệm</span>
          </span>
        </Link>
      </nav>

      {!mood && (
        <p className="rounded-2xl bg-mint p-4 text-brand-dark">
          Chạm <b>ảnh của bạn</b> ở góc trên để báo đang rảnh. Người đang rảnh được xếp lên đầu khi chủ ruộng tìm người.
        </p>
      )}

      <details className="rounded-2xl bg-stone-50 p-3">
        <summary className="cursor-pointer font-semibold text-brand"><Ico e="👀" /> Chủ ruộng thấy bạn như vầy</summary>
        <div className="mt-3">
          <WorkerCard worker={me} contact={false} link={false} />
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
