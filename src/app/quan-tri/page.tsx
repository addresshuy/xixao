import { Ico } from "@/components/ico";
import { HELP_LIMIT, LEADER_LIMIT } from "@/lib/help";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { formatDateVN, localPhone, skillLabel, todayVN } from "@/lib/constants";
import { reasonLabel } from "@/lib/reports";
import { formatKg, formatMoneyShort } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { adminAction } from "./actions";

type Stats = {
  days: number;
  users: Record<string, number> | null;
  new_users: number;
  jobs: number;
  jobs_filled: number;
  jobs_done: number;
  jobs_hidden: number;
  median_hours_to_fill: number | null;
  contacts: number;
  jobs_with_contact: number;
  applications: number;
  chosen: number;
  no_show: number;
  ratings: number;
  avg_stars: number | null;
  open_reports: number;
  by_commune: { commune: string; jobs: number; filled: number }[];
};

type MarketStats = {
  listings: number;
  listings_sold: number;
  requests: number;
  offers: number;
  deals: number;
  deals_done: number;
  deal_kg: number;
  deal_value: number;
};

type FeedStats = { posts: number; questions: number; solved: number; comments: number; tips: number; experts: number };

type Candidate = {
  id: string;
  full_name: string | null;
  commune: string | null;
  solved_count: number;
  helped_count: number;
  rating_avg: number | null;
  rating_count: number;
  expert: boolean;
  expert_note: string | null;
};

type License = {
  owner_id: string;
  license_no: string | null;
  license_photo: string | null;
  license_until: string | null;
  owner: { full_name: string | null; phone: string | null; commune: string | null } | null;
};

type Report = {
  id: number;
  reason_code: string;
  reason: string | null;
  created_at: string;
  job_id: string | null;
  profile_id: string | null;
  listing_id: string | null;
  request_id: string | null;
  post_id: string | null;
  comment_id: number | null;
  tip_id: string | null;
  post: { id: string; body: string; status: string; author_id: string; author: { full_name: string | null } | null } | null;
  comment: { id: number; post_id: string; body: string; status: string; author_id: string; author: { full_name: string | null } | null } | null;
  tip: { id: string; title: string; answer: string; status: string; answer_by: string | null; author: { full_name: string | null } | null } | null;
  listing: { id: string; crop_label: string; variety: string | null; commune: string; note: string | null; status: string; owner_id: string; owner: { full_name: string | null } | null } | null;
  request: { id: string; crop_label: string; variety: string | null; commune: string; note: string | null; status: string; buyer_id: string; buyer: { full_name: string | null } | null } | null;
  reporter: { full_name: string | null } | null;
  job: { id: string; job_type: string; work_date: string; commune: string; note: string | null; status: string; owner_id: string; owner: { full_name: string | null } | null } | null;
  target: { id: string; full_name: string | null; role: string | null; phone: string | null; is_banned: boolean } | null;
};

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

function Act({ kind, id, label, tone = "bg-stone-100 text-stone-800" }: { kind: string; id: string | number; label: string; tone?: string }) {
  return (
    <form action={adminAction} className="flex-1">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={String(id)} />
      <button className={`w-full rounded-xl px-3 py-3 font-semibold ${tone}`}>{label}</button>
    </form>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-3 border border-stone-200">
      <p className="text-sm text-stone-600">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="text-sm text-stone-600">{sub}</p>}
    </div>
  );
}

/** US-10 + số liệu pilot: chỉ quản trị viên (profiles.is_admin, đặt bằng SQL). */
async function AdminContent({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (!profile?.is_admin || profile.is_banned) redirect("/trang-chu");
  const { ngay } = await searchParams;
  const days = ngay === "7" ? 7 : ngay === "90" ? 90 : 30;

  const [{ data: stats }, { data: reportRows }, { data: banned }, { data: errors }, { data: mstats }, { data: fstats }, { data: cands }] = await Promise.all([
    supabase.rpc("admin_stats", { p_days: days }),
    supabase
      .from("reports")
      .select(
        "id, reason_code, reason, created_at, job_id, profile_id, listing_id, request_id, post_id, comment_id, tip_id, post:posts(id, body, status, author_id, author:profiles!posts_author_id_fkey(full_name)), comment:post_comments(id, post_id, body, status, author_id, author:profiles!post_comments_author_id_fkey(full_name)), tip:community_tips(id, title, answer, status, answer_by, author:profiles!community_tips_answer_by_fkey(full_name)), reporter:profiles!reports_reporter_id_fkey(full_name), job:jobs(id, job_type, work_date, commune, note, status, owner_id, owner:profiles!jobs_owner_id_fkey(full_name)), listing:produce_listings(id, crop_label, variety, commune, note, status, owner_id, owner:profiles!produce_listings_owner_id_fkey(full_name)), request:buy_requests(id, crop_label, variety, commune, note, status, buyer_id, buyer:profiles!buy_requests_buyer_id_fkey(full_name)), target:profiles!reports_profile_id_fkey(id, full_name, role, phone, is_banned)",
      )
      .eq("resolved", false)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("profiles").select("id, full_name, role, phone").eq("is_banned", true).limit(50),
    supabase
      .from("app_errors")
      .select("id, path, message, created_at")
      .gte("created_at", todayVN(-7))
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.rpc("admin_market_stats", { p_days: days }),
    supabase.rpc("admin_feed_stats", { p_days: days }),
    supabase.rpc("admin_expert_candidates"),
  ]);
  const { data: leaders } = await supabase.from("profiles").select("id, full_name, phone, commune, help_limit").gt("help_limit", HELP_LIMIT).limit(50);
  const { data: licenseRows } = await supabase
    .from("shop_papers")
    .select("owner_id, license_no, license_photo, license_until, owner:profiles!shop_papers_owner_id_fkey(full_name, phone, commune)")
    .eq("state", "cho")
    .order("submitted_at")
    .limit(30);
  const licenses = (licenseRows ?? []) as unknown as License[];
  const paths = licenses.map((l) => l.license_photo).filter((x): x is string => !!x);
  const { data: signed } = paths.length ? await supabase.storage.from("licenses").createSignedUrls(paths, 3600) : { data: [] };
  const photoUrl = new Map((signed ?? []).flatMap((x) => (x.path && x.signedUrl ? [[x.path, x.signedUrl] as const] : [])));
  const f = fstats as FeedStats | null;
  const candidates = (cands ?? []) as Candidate[];
  const s = stats as Stats | null;
  const m = mstats as MarketStats | null;
  const reports = (reportRows ?? []) as unknown as Report[];

  // Gom báo cáo theo đối tượng (tin, hoặc người nếu không gắn tin)
  const groups = new Map<string, Report[]>();
  for (const r of reports) {
    const key = r.post_id ? `post:${r.post_id}` : r.comment_id != null ? `c:${r.comment_id}` : r.tip_id ? `tip:${r.tip_id}` : r.job_id ? `job:${r.job_id}` : r.listing_id ? `l:${r.listing_id}` : r.request_id ? `r:${r.request_id}` : `p:${r.profile_id}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/trang-chu" className="back"><Ico e="←" /> Trang chủ</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Quản trị</h1>
      </div>

      <section className="flex flex-col gap-3" aria-label="Số liệu pilot">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold"><Ico e="📊" /> Số liệu {days} ngày</h2>
          <div className="flex gap-1">
            {[7, 30, 90].map((d) => (
              <Link key={d} href={`/quan-tri?ngay=${d}`} className={`rounded-full px-3 py-1 font-semibold ${d === days ? "bg-green-700 text-white" : "bg-white"}`}>
                {d} ngày
              </Link>
            ))}
          </div>
        </div>
        {s && (
          <>
            <div className="rounded-2xl bg-green-700 p-4 text-white">
              <p><Ico e="⭐" /> Chỉ số chính: tin tìm được người</p>
              <p className="text-4xl font-bold">{pct(s.jobs_filled, s.jobs)}</p>
              <p>
                {s.jobs_filled}/{s.jobs} tin
                {s.median_hours_to_fill != null && ` · thường có người sau ${String(s.median_hours_to_fill).replace(".", ",")} giờ`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Người dùng" value={Object.values(s.users ?? {}).reduce((a, b) => a + b, 0)} sub={`🌾 ${s.users?.farmer ?? 0} · 🧑‍🌾 ${s.users?.worker ?? 0} · 🚜 ${s.users?.service ?? 0} · 🛻 ${s.users?.buyer ?? 0} · 🚚 ${s.users?.hauler ?? 0} · 🏪 ${s.users?.dealer ?? 0} · mới ${s.new_users}`} />
              <Stat label="Tin có người liên hệ" value={pct(s.jobs_with_contact, s.jobs)} sub={`${s.contacts} lượt gọi / Zalo`} />
              <Stat label="Lượt nhận việc" value={s.applications} sub={`được chọn ${s.chosen}`} />
              <Stat label="Không tới" value={pct(s.no_show, s.chosen)} sub={`${s.no_show} lần`} />
              <Stat label="Làm xong" value={s.jobs_done} sub={`ẩn ${s.jobs_hidden} tin`} />
              <Stat label="Đánh giá" value={s.avg_stars != null ? `⭐ ${String(s.avg_stars).replace(".", ",")}` : "—"} sub={`${s.ratings} lượt`} />
            </div>
            {s.by_commune.length > 0 && (
              <table className="w-full rounded-2xl bg-white text-left border border-stone-200">
                <thead>
                  <tr className="text-sm text-stone-600">
                    <th className="p-2">Xã</th>
                    <th className="p-2 text-right">Tin</th>
                    <th className="p-2 text-right">Có người</th>
                  </tr>
                </thead>
                <tbody>
                  {s.by_commune.map((c) => (
                    <tr key={c.commune} className="border-t border-stone-100">
                      <td className="p-2">{c.commune}</td>
                      <td className="p-2 text-right">{c.jobs}</td>
                      <td className="p-2 text-right">{pct(c.filled, c.jobs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </section>

      {m && (
        <section className="flex flex-col gap-3" aria-label="Số liệu chợ">
          <h2 className="text-xl font-bold"><Ico e="🧺" /> Chợ nông sản {days} ngày</h2>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Tin bán" value={m.listings} sub={`đã bán ${m.listings_sold}`} />
            <Stat label="Tin cần mua" value={m.requests} />
            <Stat label="Đơn đã chốt" value={pct(m.deals, m.offers)} sub={`${m.deals}/${m.offers} đề nghị · giao xong ${m.deals_done}`} />
            <Stat label="Hàng đã chốt" value={formatKg(Number(m.deal_kg))} sub={`≈ ${formatMoneyShort(Number(m.deal_value))}`} />
          </div>
        </section>
      )}

      {f && (
        <section className="flex flex-col gap-3" aria-label="Số liệu bảng tin">
          <h2 className="text-xl font-bold"><Ico e="🏡" /> Bảng tin xóm {days} ngày</h2>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Bài đăng" value={f.posts} sub={`${f.comments} bình luận`} />
            <Stat label="Câu hỏi được giải quyết" value={pct(f.solved, f.questions)} sub={`${f.solved}/${f.questions} câu hỏi`} />
            <Stat label="Bài sổ tay bà con" value={f.tips} />
            <Stat label="Nông dân giỏi" value={f.experts} />
          </div>
        </section>
      )}

      <section id="giay-dai-ly" className="flex scroll-mt-4 flex-col gap-3" aria-label="Giấy bán thuốc chờ duyệt">
        <h2 className="text-xl font-bold"><Ico e="🏪" /> Giấy bán thuốc chờ duyệt ({licenses.length})</h2>
        <p className="text-stone-600">Coi ảnh có đúng Giấy chứng nhận đủ điều kiện buôn bán thuốc bảo vệ thực vật, đúng tên, đúng số, còn hạn. Duyệt rồi thì bà con mới thấy các món thuốc.</p>
        {licenses.map((l) => (
          <article key={l.owner_id} className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4" data-testid="license-row">
            <div>
              <h3 className="text-lg font-bold">{l.owner?.full_name ?? "?"}</h3>
              <p>{[l.owner?.commune, l.owner?.phone && localPhone(l.owner.phone)].filter(Boolean).join(", ")}</p>
              <p>Số giấy: <b>{l.license_no}</b></p>
            </div>
            {l.license_photo && photoUrl.get(l.license_photo) ? (
              <a href={photoUrl.get(l.license_photo)} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl.get(l.license_photo)} alt="Ảnh giấy bán thuốc" className="max-h-96 w-full rounded-xl bg-stone-50 object-contain" />
              </a>
            ) : <p className="text-red-800">Không mở được ảnh.</p>}
            <form action={adminAction} className="flex flex-col gap-2">
              <input type="hidden" name="kind" value="license_ok" />
              <input type="hidden" name="id" value={l.owner_id} />
              <label className="label" htmlFor={`until-${l.owner_id}`}>Hạn ghi trên giấy</label>
              <input id={`until-${l.owner_id}`} type="date" name="until" required min={todayVN()} defaultValue={l.license_until ?? ""} className="input" />
              <button className="btn-primary">Duyệt</button>
            </form>
            <form action={adminAction} className="flex gap-2">
              <input type="hidden" name="kind" value="license_no" />
              <input type="hidden" name="id" value={l.owner_id} />
              <input name="reason" required maxLength={200} className="input min-w-0 flex-1" placeholder="Lý do, vd: Ảnh mờ, chưa thấy số" aria-label="Lý do không duyệt" />
              <button className="rounded-xl bg-stone-100 px-3 py-3 font-semibold">Không duyệt</button>
            </form>
          </article>
        ))}
      </section>

      <section className="flex flex-col gap-2" aria-label="Nông dân giỏi">
        <h2 className="text-xl font-bold"><Ico e="🌟" /> Nông dân giỏi</h2>
        <p className="text-stone-600">Tự có khi 3 câu trả lời được chọn. Trao tay khi có thành quả thật (năng suất, hàng đạt chuẩn); gỡ khi chỉ sai gây hại.</p>
        {candidates.length === 0 && <p className="rounded-2xl bg-white p-4 text-stone-600">Chưa có ai trả lời được câu hỏi nào.</p>}
        {candidates.map((c) => (
          <div key={c.id} className="flex flex-col gap-2 rounded-2xl bg-white p-3 border border-stone-200">
            <p>
              <b>{c.full_name ?? "?"}</b> {c.expert && <Ico e="🌟" />} <span className="text-stone-600">· {c.commune}</span>
              <span className="block text-sm text-stone-600">
                <Ico e="✅" /> {c.solved_count} câu giải quyết · <Ico e="🙌" /> {c.helped_count} lượt giúp
                {c.rating_count ? <> · <Ico e="⭐" /> {String(c.rating_avg).replace(".", ",")} ({c.rating_count})</> : ""}
                {c.expert_note ? <> · <Ico e="🏆" /> {c.expert_note}</> : ""}
              </span>
            </p>
            <form action={adminAction} className="flex gap-2">
              <input type="hidden" name="kind" value={c.expert ? "expert_off" : "expert_on"} />
              <input type="hidden" name="id" value={c.id} />
              {!c.expert && <input name="note" className="input min-w-0 flex-1" placeholder="Thành quả, vd: Lúa 1,1 tấn/công" maxLength={120} aria-label="Thành quả" />}
              <button className={`rounded-xl px-3 py-3 font-semibold ${c.expert ? "bg-stone-100 text-stone-800" : "bg-amber-100 text-amber-900"}`}>
                {c.expert ? "Gỡ huy hiệu" : <><Ico e="🌟" /> Trao</>}
              </button>
            </form>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2" aria-label="Tổ trưởng đăng giúp">
        <h2 className="text-xl font-bold"><Ico e="🤝" /> Tổ trưởng đăng giúp ({leaders?.length ?? 0})</h2>
        <p className="text-stone-600">Mỗi người đăng giùm tối đa {HELP_LIMIT} cô chú. Tổ trưởng được {LEADER_LIMIT}.</p>
        {(leaders ?? []).map((l) => (
          <div key={l.id} className="flex items-center gap-2 rounded-xl bg-stone-50 p-3">
            <span className="flex-1"><b>{l.full_name ?? "?"}</b> · {l.commune} · {l.help_limit} người</span>
            <form action={adminAction}>
              <input type="hidden" name="kind" value="leader_off" />
              <input type="hidden" name="id" value={l.id} />
              <button className="rounded-xl bg-stone-200 px-3 py-2 font-semibold">Trả về {HELP_LIMIT}</button>
            </form>
          </div>
        ))}
        <form action={adminAction} className="flex gap-2">
          <input type="hidden" name="kind" value="leader_on" />
          <input name="id" inputMode="tel" className="input min-w-0 flex-1" placeholder="Số điện thoại tổ trưởng" aria-label="Số điện thoại tổ trưởng" />
          <button className="rounded-xl bg-amber-100 px-3 py-3 font-semibold text-amber-900">Cho {LEADER_LIMIT} người</button>
        </form>
      </section>

      <section className="flex flex-col gap-3" aria-label="Báo cáo chờ xử lý">
        <h2 className="text-xl font-bold"><Ico e="🚩" /> Báo cáo chờ xử lý ({reports.length})</h2>
        {groups.size === 0 && <p className="rounded-2xl bg-white p-4 text-stone-600">Không có báo cáo nào. <Ico e="🎉" /></p>}
        {[...groups.entries()].map(([key, rs]) => {
          const r0 = rs[0];
          const job = r0.job;
          const item = r0.listing ?? r0.request;
          const itemOwner = r0.listing
            ? { id: r0.listing.owner_id, name: r0.listing.owner?.full_name }
            : r0.request
              ? { id: r0.request.buyer_id, name: r0.request.buyer?.full_name }
              : null;
          const feed = r0.post
            ? { kind: "hide_post", id: r0.post.id, label: "Bài bảng tin", text: r0.post.body, status: r0.post.status, href: `/bang-tin/${r0.post.id}`, person: { id: r0.post.author_id, name: r0.post.author?.full_name } }
            : r0.comment
              ? { kind: "hide_comment", id: String(r0.comment.id), label: "Bình luận", text: r0.comment.body, status: r0.comment.status, href: `/bang-tin/${r0.comment.post_id}`, person: { id: r0.comment.author_id, name: r0.comment.author?.full_name } }
              : r0.tip
                ? { kind: "hide_tip", id: r0.tip.id, label: "Bài sổ tay bà con", text: `${r0.tip.title}\n${r0.tip.answer}`, status: r0.tip.status, href: `/so-tay/kinh-nghiem/${r0.tip.id}`, person: { id: r0.tip.answer_by, name: r0.tip.author?.full_name } }
                : null;
          const person = feed ? feed.person : job ? { id: job.owner_id, name: job.owner?.full_name } : itemOwner ?? { id: r0.target?.id, name: r0.target?.full_name };
          return (
            <article key={key} className="rounded-2xl bg-white p-4 border border-stone-200 ring-2 ring-red-200">
              {feed ? (
                <>
                  <p className="text-sm text-stone-600">{feed.label} · {rs.length} báo cáo</p>
                  <p>Người viết: <b>{feed.person.name ?? "?"}</b>{feed.status === "hidden" && " · (đã ẩn)"}</p>
                  <p className="mt-1 line-clamp-6 whitespace-pre-line rounded-xl bg-stone-50 p-2">{feed.text}</p>
                  <Link href={feed.href} className="text-brand underline">Mở xem</Link>
                </>
              ) : item && !job ? (
                <>
                  <p className="text-sm text-stone-600">{r0.listing ? "Tin bán nông sản" : "Tin cần mua"} · {rs.length} báo cáo</p>
                  <h3 className="text-lg font-bold">
                    {item.crop_label}
                    {item.variety ? ` · ${item.variety}` : ""} · {item.commune}
                  </h3>
                  <p>Người đăng: <b>{person.name}</b>{item.status === "hidden" && " · (đã ẩn)"}</p>
                  {item.note && <p className="mt-1 whitespace-pre-line rounded-xl bg-stone-50 p-2">{item.note}</p>}
                </>
              ) : job ? (
                <>
                  <p className="text-sm text-stone-600">Tin việc · {rs.length} báo cáo</p>
                  <h3 className="text-lg font-bold">
                    {skillLabel(job.job_type)} · {formatDateVN(job.work_date)} · {job.commune}
                  </h3>
                  <p>Người đăng: <b>{job.owner?.full_name}</b>{job.status === "hidden" && " · (đã ẩn)"}</p>
                  {job.note && <p className="mt-1 whitespace-pre-line rounded-xl bg-stone-50 p-2">{job.note}</p>}
                </>
              ) : (
                <>
                  <p className="text-sm text-stone-600">Tài khoản · {rs.length} báo cáo</p>
                  <h3 className="text-lg font-bold">
                    {r0.target?.full_name ?? "?"} {r0.target?.role === "worker" ? <Ico e="🧑‍🌾" /> : r0.target?.role === "service" ? <Ico e="🚜" /> : r0.target?.role === "buyer" ? <Ico e="🛻" /> : r0.target?.role === "hauler" ? <Ico e="🚚" /> : r0.target?.role === "dealer" ? <Ico e="🏪" /> : <Ico e="🌾" />}
                  </h3>
                  {r0.target?.phone && <p className="text-stone-600">SĐT {localPhone(r0.target.phone)}</p>}
                </>
              )}
              <ul className="mt-2 flex flex-col gap-1">
                {rs.map((r) => (
                  <li key={r.id} className="rounded-xl bg-red-50 p-2">
                    <b>{reasonLabel(r.reason_code)}</b>
                    {r.reason && <span className="block">“{r.reason}”</span>}
                    <span className="block text-sm text-stone-600">
                      {r.reporter?.full_name ?? "?"} · {formatDateVN(r.created_at.slice(0, 10))}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {job && job.status !== "hidden" && <Act kind="hide" id={job.id} label="🙈 Ẩn tin" tone="bg-amber-100 text-amber-900" />}
                {item && !job && item.status !== "hidden" && <Act kind="hide_market" id={item.id} label="🙈 Ẩn tin" tone="bg-amber-100 text-amber-900" />}
                {feed && feed.status !== "hidden" && <Act kind={feed.kind} id={feed.id} label="🙈 Ẩn" tone="bg-amber-100 text-amber-900" />}
                {person.id && <Act kind="ban" id={person.id} label={`🔒 Khoá ${person.name ?? "tài khoản"}`} tone="bg-red-700 text-white" />}
                <div className="flex w-full gap-2">
                  {rs.map((r, i) => i === 0 && <Act key={r.id} kind="dismiss" id={r.id} label={rs.length > 1 ? "Bỏ qua 1 báo cáo" : "Bỏ qua (không vi phạm)"} />)}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="flex flex-col gap-2" aria-label="Tài khoản đang khoá">
        <h2 className="text-xl font-bold"><Ico e="🔒" /> Đang khoá ({banned?.length ?? 0})</h2>
        {(banned ?? []).map((b) => (
          <div key={b.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3 border border-stone-200">
            <span>
              <b>{b.full_name ?? "?"}</b>
              {b.phone && <span className="block text-sm text-stone-600">{localPhone(b.phone)}</span>}
            </span>
            <div className="w-32">
              <Act kind="unban" id={b.id} label="Mở khoá" />
            </div>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2" aria-label="Lỗi app">
        <h2 className="text-xl font-bold"><Ico e="🐞" /> Lỗi app 7 ngày qua ({errors?.length === 20 ? "20+" : (errors?.length ?? 0)})</h2>
        {!errors?.length && <p className="text-stone-600">Không có lỗi nào được ghi lại.</p>}
        {(errors ?? []).map((e) => (
          <details key={e.id} className="rounded-2xl bg-white p-3 border border-stone-200">
            <summary className="cursor-pointer">
              <b>{e.path}</b> · {new Date(e.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
            </summary>
            <p className="mt-1 text-sm break-words text-stone-700">{e.message}</p>
          </details>
        ))}
      </section>
    </div>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/quan-tri">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <AdminContent searchParams={searchParams as Promise<{ ngay?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
