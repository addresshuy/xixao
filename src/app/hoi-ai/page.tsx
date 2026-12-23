import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { AI_DAILY_LIMIT, aiEnabled, type AiAnswer } from "@/lib/ai";
import { CROPS, cropOf, findCrop, isCustom } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { AnswerView } from "./answer-view";
import { AskForm } from "./ask-form";

type Row = { id: string; crop: string | null; question: string; had_photo: boolean; answer: AiAnswer; created_at: string };

async function AskContent({ searchParams }: { searchParams: Promise<{ cay?: string; thua?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.is_banned) redirect("/bi-khoa");
  if (!aiEnabled()) redirect("/so-tay");
  const q = await searchParams;

  let plot: { id: string; name: string; crop: string; crop_name: string | null; crop_icon: string | null } | null = null;
  if (q.thua && /^[0-9a-f-]{36}$/.test(q.thua)) {
    const { data } = await supabase.from("plots").select("id, name, crop, crop_name, crop_icon").eq("id", q.thua).maybeSingle();
    plot = data;
  }
  const { data } = await supabase
    .from("ai_questions")
    .select("id, crop, question, had_photo, answer, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  const rows = (data ?? []) as Row[];
  const since = new Date(`${todayVN()}T00:00:00+07:00`).getTime();
  const usedToday = rows.filter((r) => new Date(r.created_at).getTime() >= since).length;

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href={plot ? `/ruong-cua-toi/${plot.id}` : "/so-tay"} className="back"><Ico e="←" /> Quay lại</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800"><Ico e="📷" /> Hỏi AI về sâu bệnh</h1>
      </div>
      <AskForm
        crops={[...CROPS, ...(plot && isCustom(cropOf(plot)) ? [cropOf(plot)] : [])].map(({ value, icon, label }) => ({ value, icon, label }))}
        defaultCrop={plot?.crop ?? (findCrop(q.cay ?? "") ? q.cay! : null)}
        plotId={plot?.id ?? null}
        plotName={plot?.name ?? null}
        left={Math.max(0, AI_DAILY_LIMIT - usedToday)}
      />
      {rows.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-bold"><Ico e="🕘" /> Đã hỏi</h2>
          {rows.map((r) => (
            <details key={r.id} className="rounded-2xl bg-white border border-stone-200">
              <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3">
                <span className="text-2xl" aria-hidden>{r.had_photo ? <Ico e="📷" /> : findCrop(r.crop ?? "")?.icon ?? <Ico e="💬" />}</span>
                <span className="min-w-0 flex-1">
                  <b className="line-clamp-1 text-lg">{r.question || r.answer.likely[0]?.name || "Hỏi bằng ảnh"}</b>
                  <span className="text-stone-600">{formatDateVN(new Date(new Date(r.created_at).getTime() + 7 * 3600_000).toISOString().slice(0, 10))}</span>
                </span>
              </summary>
              <div className="border-t border-stone-100 p-4">
                <AnswerView a={r.answer} />
              </div>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}

export default function AskPage({ searchParams }: PageProps<"/hoi-ai">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <AskContent searchParams={searchParams as Promise<{ cay?: string; thua?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
