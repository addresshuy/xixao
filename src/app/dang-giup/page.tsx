import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { timeAgo } from "@/lib/feed";
import { HELP_ERRORS, HELP_KINDS, HELPED_COLUMNS, type HelpedPerson } from "@/lib/help";
import { getCurrentProfile } from "@/lib/supabase/server";
import { answerRequest, postForRequest, removeHelped, setHelper } from "./actions";
import { AddHelpedForm } from "./add-form";

type Req = { id: string; from_id: string; kind: string; body: string; created_at: string; from: { full_name: string | null } | null };

/** Đăng giúp: danh sách cô chú mình lo giùm, lời bà con nhờ, bật nhận lời nhờ. */
async function HelpContent({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { loi } = await searchParams;
  const [{ data: people }, { data: reqs }, { data: jobs }, { data: listings }] = await Promise.all([
    supabase.from("helped_people").select(HELPED_COLUMNS).eq("helper_id", userId).order("created_at"),
    supabase
      .from("help_requests")
      .select("id, from_id, kind, body, created_at, from:profiles!help_requests_from_id_fkey(full_name)")
      .eq("to_id", userId)
      .eq("status", "open")
      .order("created_at", { ascending: false }),
    supabase.from("jobs").select("id, for_person, status").eq("owner_id", userId).not("for_person", "is", null).eq("status", "open"),
    supabase.from("produce_listings").select("id, for_person, status").eq("owner_id", userId).not("for_person", "is", null).eq("status", "open"),
  ]);
  const list = (people ?? []) as HelpedPerson[];
  const requests = (reqs ?? []) as unknown as Req[];
  const limit = (profile as { help_limit?: number }).help_limit ?? 5;
  const isHelper = !!(profile as { is_helper?: boolean }).is_helper;
  const openOf = (id: string) => ({
    jobs: (jobs ?? []).filter((j) => j.for_person === id),
    listings: (listings ?? []).filter((l) => l.for_person === id),
  });

  return (
    <div className="flex flex-col gap-5">
      {loi && <p className="rounded-2xl bg-red-50 p-3 font-semibold text-red-800" role="alert">{HELP_ERRORS[loi] ?? "Chưa làm được, bạn thử lại nhé."}</p>}
      {requests.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="help-requests">
          <h2 className="text-xl font-bold"><Ico e="🙏" /> Bà con nhờ bạn đăng giùm</h2>
          {requests.map((r) => {
            const k = HELP_KINDS.find((x) => x.value === r.kind);
            return (
              <article key={r.id} className="flex flex-col gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 p-3">
                <p className="font-bold">{r.from?.full_name ?? "Bà con"}, <Ico e={k?.icon} /> {k?.label}<span className="font-normal text-stone-600">, {timeAgo(r.created_at)}</span></p>
                <p className="text-lg">“{r.body}”</p>
                <div className="flex flex-wrap gap-2">
                  {r.kind !== "khac" && (
                    <form action={postForRequest} className="flex-1">
                      <input type="hidden" name="id" value={r.id} />
                      <button className="min-h-12 w-full rounded-xl bg-brand font-bold text-white">Đăng giùm</button>
                    </form>
                  )}
                  <form action={answerRequest} className="flex-1">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value="done" />
                    <button className="min-h-12 w-full rounded-xl border-2 border-brand font-bold text-brand">Đã đăng xong</button>
                  </form>
                  <form action={answerRequest} className="basis-full text-right">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value="declined" />
                    <button className="min-h-12 px-2 text-stone-600 underline">Không giúp được</button>
                  </form>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">Cô chú bạn lo giùm <span className="font-normal text-stone-600">({list.length}/{limit})</span></h2>
        {list.length === 0 && (
          <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">
            Nhà ai không rành điện thoại (ông bà, cô chú hàng xóm), bạn thêm vô đây rồi đăng tìm người làm, đăng bán nông sản giùm họ.
          </p>
        )}
        <ul className="flex flex-col gap-2" data-testid="helped-list">
          {list.map((h) => {
            const o = openOf(h.id);
            return (
              <li key={h.id} className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-3" data-testid="helped-person">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-mint text-2xl" aria-hidden><Ico e="👵" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold">{h.full_name}</p>
                    <p className="text-stone-600">{[h.relation, h.commune, h.phone ?? "chưa có số"].filter(Boolean).join(", ")}</p>
                  </div>
                </div>
                {(o.jobs.length > 0 || o.listings.length > 0) && (
                  <p className="flex flex-wrap gap-2">
                    {o.jobs.map((j, i) => (
                      <Link key={j.id} href={`/viec-cua-toi?tin=${j.id}`} className="rounded-full bg-mint px-3 py-1 font-semibold text-brand-dark"><Ico e="👷" /> Tin việc {o.jobs.length > 1 ? i + 1 : ""} ›</Link>
                    ))}
                    {o.listings.map((l, i) => (
                      <Link key={l.id} href={`/cho/${l.id}`} className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-900"><Ico e="🧺" /> Tin bán {o.listings.length > 1 ? i + 1 : ""} ›</Link>
                    ))}
                  </p>
                )}
                <div className="flex gap-2">
                  <Link href={`/dang-viec?cho=${h.id}`} className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-brand font-bold text-white"><Ico e="👷" /> Tìm người làm</Link>
                  <Link href={`/cho/ban?cho=${h.id}`} className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-amber-500 font-bold text-white"><Ico e="🧺" /> Bán nông sản</Link>
                </div>
                <form action={removeHelped} className="text-right">
                  <input type="hidden" name="id" value={h.id} />
                  <button className="text-sm text-stone-500 underline">Bỏ khỏi danh sách</button>
                </form>
              </li>
            );
          })}
        </ul>
        <AddHelpedForm defaultCommune={profile!.commune ?? ""} full={list.length >= limit} />
      </section>

      <form action={setHelper} className="flex items-center gap-3 rounded-2xl bg-mint p-4" data-testid="helper-toggle">
        <input type="hidden" name="on" value={isHelper ? "0" : "1"} />
        <div className="flex-1">
          <p className="font-bold">{isHelper ? <><Ico e="✅" /> Bà con gần đây nhờ bạn được</> : "Cho bà con gần đây nhờ bạn đăng giùm?"}</p>
          <p className="text-sm text-stone-700">Bà con cùng ấp hoặc trong 5 cây số thấy tên bạn ở mục “Nhờ đăng giùm”.</p>
        </div>
        <button className={`min-h-12 rounded-xl px-4 font-bold ${isHelper ? "border-2 border-stone-400 bg-white text-stone-700" : "bg-brand text-white"}`}>
          {isHelper ? "Tắt" : "Bật"}
        </button>
      </form>

      <Link href="/dang-giup/nho" className="flex min-h-14 items-center justify-between rounded-2xl border border-stone-200 bg-white px-4 text-lg font-semibold">
        <Ico e="🙏" /> Tôi muốn nhờ người khác đăng giùm <span aria-hidden>›</span>
      </Link>
    </div>
  );
}

export default function HelpPage({ searchParams }: PageProps<"/dang-giup">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/dang" className="back"><Ico e="←" /> Đăng tin</Link>
      <h1 className="text-3xl font-extrabold text-brand"><Ico e="🤝" /> Đăng giúp bà con</h1>
      <Suspense fallback={<Loading />}>
        <HelpContent searchParams={searchParams as Promise<{ loi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
