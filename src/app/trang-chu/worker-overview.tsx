import Link from "next/link";
import { TileSheet } from "@/components/tile-sheet";
import { Ledger } from "@/components/ledger/ledger";
import { WorkerCard, type Worker } from "@/components/worker-card";
import type { activeMood } from "@/lib/moods";
import { formatRating } from "@/lib/specialties";
import { skillLabel, todayVN } from "@/lib/constants";
import { formatMoneyShort } from "@/lib/money";
import { WAGE_UNITS } from "@/lib/wage";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Đơn vị tính được thành tiền ngay (1 người làm 1 ngày / buổi / trọn gói). */
const COUNTABLE = new Set(["ngay", "buoi", "tron_goi"]);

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

  // Tiền công tháng này: việc được chọn, ngày làm trong tháng tới hôm nay
  const month = today.slice(0, 7);
  const { data: workedRows } = await supabase
    .from("applications")
    .select("job:jobs(job_type, work_date, status, wage_amount, wage_unit, owner:profiles!jobs_owner_id_fkey(full_name))")
    .eq("worker_id", me.id)
    .eq("status", "chosen");
  const worked = ((workedRows ?? []) as unknown as {
    job: { job_type: string; work_date: string; status: string; wage_amount: number | null; wage_unit: string | null; owner: { full_name: string | null } | null } | null;
  }[])
    .map((r) => r.job!)
    .filter((j) => j && j.work_date.startsWith(month) && j.work_date <= today)
    .sort((a, b) => b.work_date.localeCompare(a.work_date));
  const uncounted = worked.filter((j) => j.wage_amount == null || !COUNTABLE.has(j.wage_unit ?? "")).length;

  return (
    <>
      <nav aria-label="Thu chi, đánh giá, kinh nghiệm" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        <Ledger
          supabase={supabase}
          userId={me.id}
          role={role}
          auto={worked.map((j) => ({
            dir: "thu" as const,
            label: `Tiền công: ${skillLabel(j.job_type)}`,
            sub: `${j.work_date.slice(8, 10)}/${j.work_date.slice(5, 7)} · ${j.owner?.full_name ?? "Chủ ruộng"}${j.wage_amount != null && !COUNTABLE.has(j.wage_unit ?? "") ? ` · ${formatMoneyShort(j.wage_amount)} / ${WAGE_UNITS.find((u) => u.value === j.wage_unit)?.label ?? ""}` : ""}`,
            amount: j.wage_amount != null && COUNTABLE.has(j.wage_unit ?? "") ? j.wage_amount : null,
          }))}
          autoNote={uncounted ? `${uncounted} việc trả theo giờ, công đất, ký hoặc thoả thuận chưa cộng vào. Làm xong bạn ghi số tiền thật ở "Tiền công ngoài app" nhé.` : undefined}
        />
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
          👆 Chạm <b>ảnh của bạn</b> ở góc trên để báo đang rảnh. Người đang rảnh được xếp lên đầu khi chủ ruộng tìm người.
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
