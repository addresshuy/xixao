import { Ico, Txt } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { timeAgo } from "@/lib/feed";
import { HELP_KINDS } from "@/lib/help";
import { getCurrentProfile } from "@/lib/supabase/server";
import { RequestForm } from "./request-form";

const STATUS: Record<string, string> = { open: "⏳ Chờ đăng", done: "✅ Đã đăng", declined: "Chưa giúp được" };

/** Nhờ đăng giùm: ngại gõ thì nói 1 câu, người đăng giúp trong ấp / gần đây đăng thay. */
async function AskContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const [{ data: helpers }, { data: mine }] = await Promise.all([
    supabase.rpc("helpers_near_me"),
    supabase
      .from("help_requests")
      .select("id, kind, body, status, created_at, to:profiles!help_requests_to_id_fkey(full_name)")
      .eq("from_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const hs = (helpers ?? []) as { id: string; full_name: string; hamlet: string | null; same_hamlet: boolean }[];
  const sent = (mine ?? []) as unknown as { id: string; kind: string; body: string; status: string; created_at: string; to: { full_name: string | null } | null }[];
  return (
    <div className="flex flex-col gap-5">
      {hs.length === 0 ? (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700" data-testid="no-helpers">
          Quanh đây chưa ai nhận đăng giùm. Nhờ con cháu hoặc tổ trưởng vào mục “Đăng giúp bà con” bật lên nhé.
        </p>
      ) : (
        <RequestForm helpers={hs} />
      )}
      {sent.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="my-requests">
          <h2 className="text-xl font-bold">Đã nhờ</h2>
          {sent.map((r) => (
            <p key={r.id} className="rounded-2xl border border-stone-200 bg-white p-3">
              <b><Txt t={STATUS[r.status]} /></b>, {r.to?.full_name ?? "Bà con"}, {HELP_KINDS.find((k) => k.value === r.kind)?.label}, {timeAgo(r.created_at)}
              <br />
              <span className="text-stone-700">“{r.body}”</span>
            </p>
          ))}
        </section>
      )}
    </div>
  );
}

export default function AskPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/dang" className="back"><Ico e="←" /> Đăng tin</Link>
      <h1 className="text-3xl font-extrabold text-brand"><Ico e="🙏" /> Nhờ đăng giùm</h1>
      <p className="text-stone-700">Không rành gõ chữ? Nói một câu, người trong ấp đăng giùm cho.</p>
      <Suspense fallback={<Loading />}>
        <AskContent />
      </Suspense>
      <AppNav />
    </div>
  );
}
