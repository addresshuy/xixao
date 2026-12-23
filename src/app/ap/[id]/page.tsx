import { Ico } from "@/components/ico";
import { jobTitle } from "@/lib/job-note";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ShareButton } from "@/components/share-button";
import { formatDateVN, ROLES, SKILLS, todayVN } from "@/lib/constants";
import { findCrop } from "@/lib/crops";
import { postKind, timeAgo } from "@/lib/feed";
import { getCurrentProfile } from "@/lib/supabase/server";
import { initial, isSwap, loadHamlet } from "@/lib/xom";
import { TaskRow } from "@/components/task-row";
import { loadUpcoming } from "@/lib/community";
import { JoinHamlet } from "./join-hamlet";

type Member = { id: string; full_name: string | null; role: string | null; vouch_count: number; expert: boolean | null };
type Row = { key: string; at: string; tag: string; tone: string; title: string; sub: string; href: string };

const TONE = {
  swap: "bg-amber-100 text-amber-900",
  job: "bg-mint text-brand-dark",
  sell: "bg-orange-100 text-orange-900",
  post: "bg-sky-100 text-sky-900",
};

/** Trang ấp: bà con trong ấp, ấp đang trồng gì, tin mới trong ấp, mời nhà bên cạnh. */
async function HamletContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (!profile?.role || !profile.full_name) redirect(profile?.role ? "/ho-so" : "/chon-vai-tro");
  const hamlet = await loadHamlet(supabase, id);
  if (!hamlet) notFound();
  const mine = profile.hamlet_id === id;
  const sameCommune = (profile.commune ?? "").trim().toLowerCase() === hamlet.commune.trim().toLowerCase();

  const { data: m } = await supabase
    .from("profiles")
    .select("id, full_name, role, vouch_count, expert")
    .eq("hamlet_id", id)
    .eq("is_banned", false)
    .not("full_name", "is", null)
    .order("vouch_count", { ascending: false })
    .limit(500);
  const members = (m ?? []) as Member[];
  const ids = members.map((x) => x.id);
  const since = todayVN(-30);

  const none = Promise.resolve({ data: [] as never[] });
  const [crops, jobs, posts, listings, tasks] = await Promise.all([
    supabase.rpc("hamlet_crops", { p_hamlet: id }),
    ids.length
      ? supabase.from("jobs").select("id, job_type, work_date, workers_needed, pay_kind, wage_amount, created_at, owner_id, note").in("owner_id", ids).eq("status", "open").gte("work_date", todayVN()).order("created_at", { ascending: false }).limit(20)
      : none,
    ids.length
      ? supabase.from("posts").select("id, kind, body, like_count, created_at, author_id").in("author_id", ids).neq("status", "hidden").gte("created_at", since).order("created_at", { ascending: false }).limit(20)
      : none,
    ids.length
      ? supabase.from("produce_listings").select("id, crop_label, quantity_kg, price_per_kg, created_at, owner_id").in("owner_id", ids).eq("status", "open").order("created_at", { ascending: false }).limit(10)
      : none,
    loadUpcoming(supabase, todayVN(), 30),
  ]);
  const nameOf = (uid: string) => members.find((x) => x.id === uid)?.full_name ?? "Bà con";

  const cropRows = ((crops.data ?? []) as { crop: string; crop_name: string | null; homes: number; harvest_soon: number }[]).map((c) => {
    const k = findCrop(c.crop);
    return { label: k?.label ?? c.crop_name ?? "Cây khác", icon: k?.icon ?? "🌱", homes: Number(c.homes), soon: Number(c.harvest_soon) };
  });
  const maxHomes = Math.max(1, ...cropRows.map((c) => c.homes));
  const soon = cropRows.filter((c) => c.soon > 0).sort((a, b) => b.soon - a.soon)[0];

  const rows: Row[] = [
    ...((jobs.data ?? []) as { id: string; job_type: string; work_date: string; workers_needed: number; pay_kind: string; created_at: string; owner_id: string; note: string | null }[]).map((j) => ({
      key: "j" + j.id,
      at: j.created_at,
      tag: isSwap(j.pay_kind) ? "Đổi công" : "Cần người",
      tone: isSwap(j.pay_kind) ? TONE.swap : TONE.job,
      title: `${nameOf(j.owner_id)} cần ${j.workers_needed} người: ${jobTitle(j, SKILLS.find((s) => s.value === j.job_type)?.label ?? "làm").toLowerCase()}`,
      sub: formatDateVN(j.work_date),
      href: j.owner_id === userId ? `/viec-cua-toi?tin=${j.id}` : `/viec/${j.id}`,
    })),
    ...((posts.data ?? []) as { id: string; kind: string; body: string; like_count: number; created_at: string; author_id: string }[]).map((p) => ({
      key: "p" + p.id,
      at: p.created_at,
      tag: postKind(p.kind).label,
      tone: TONE.post,
      title: `${nameOf(p.author_id)}: ${p.body.length > 70 ? p.body.slice(0, 70) + "…" : p.body}`,
      sub: [timeAgo(p.created_at), p.like_count ? `${p.like_count} nhà thấy hay` : null].filter(Boolean).join(", "),
      href: `/bang-tin/${p.id}`,
    })),
    ...((listings.data ?? []) as { id: string; crop_label: string; quantity_kg: number; created_at: string; owner_id: string }[]).map((l) => ({
      key: "l" + l.id,
      at: l.created_at,
      tag: "Bán",
      tone: TONE.sell,
      title: `${nameOf(l.owner_id)} bán ${l.quantity_kg.toLocaleString("vi-VN")} ký ${l.crop_label.toLowerCase()}`,
      sub: timeAgo(l.created_at),
      href: `/cho/${l.id}`,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 12);

  return (
    <div className="flex flex-col gap-5">
      <header className="-mx-5 -mt-4 flex flex-col gap-1 bg-brand px-5 pt-5 pb-5 text-white">
        {mine ? (
          <Link href="/ap/chon" className="back font-semibold text-mint underline">‹ Đổi ấp</Link>
        ) : (
          <Link href="/trang-chu" className="back font-semibold text-mint underline">‹ Tin xóm</Link>
        )}
        <h1 className="text-3xl leading-tight font-extrabold">{hamlet.name}</h1>
        <p className="opacity-90">
          {members.length} nhà, xã {hamlet.commune}
          {hamlet.district ? `, ${hamlet.district}` : ""}
        </p>
        {members.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-hidden>
            {members.slice(0, 6).map((x) => (
              <span key={x.id} className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/70 bg-mint text-sm font-extrabold text-brand-dark">
                {initial(x.full_name)}
              </span>
            ))}
            {members.length > 6 && <span className="rounded-full bg-brand-dark px-3 py-1.5 text-sm font-bold">+{members.length - 6} nhà</span>}
          </div>
        )}
      </header>

      {!mine && sameCommune && <JoinHamlet hamletId={hamlet.id} name={hamlet.name} />}

      {mine && (
        <nav className="grid grid-cols-2 gap-2" aria-label="Trong ấp">
          <Link href="/trang-chu?xa=ap" className="flex min-h-13 items-center justify-center rounded-2xl bg-mint px-3 text-center font-bold text-brand-dark"><Ico e="📰" /> Tin trong ấp</Link>
          <Link href="/van-cong" className="flex min-h-13 items-center justify-center rounded-2xl bg-amber-100 px-3 text-center font-bold text-amber-900"><Ico e="🤝" /> Sổ đổi công</Link>
        </nav>
      )}

      <section className="card flex flex-col gap-2" data-testid="hamlet-crops">
        <h2 className="text-lg font-extrabold">Ấp mình đang trồng</h2>
        {cropRows.length === 0 ? (
          <p className="text-stone-600">Chưa nhà nào khai ruộng trên app.</p>
        ) : (
          cropRows.map((c) => (
            <div key={c.label} className="flex items-center gap-3">
              <span className="w-28 shrink-0 font-semibold">
                <span aria-hidden><Ico e={c.icon} /></span> {c.label}
              </span>
              <span className="h-3.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                <span className="block h-full rounded-full bg-brand" style={{ width: `${(c.homes / maxHomes) * 100}%` }} />
              </span>
              <span className="w-16 shrink-0 text-right text-stone-600">{c.homes} nhà</span>
            </div>
          ))
        )}
        {soon && (
          <p className="font-semibold text-brand-dark">
            {soon.soon} nhà thu hoạch {soon.label.toLowerCase()} trong 2 tuần tới
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2" data-testid="hamlet-tasks">
        <h2 className="text-lg font-extrabold"><Ico e="🤝" /> Việc chung của ấp</h2>
        {tasks.filter((t) => t.hamlet_id === id).map((t) => (
          <TaskRow key={t.id} t={t} count={-1} />
        ))}
        {mine && (
          <Link href="/viec-chung/moi" className="font-semibold text-brand underline">＋ Rủ bà con làm việc chung</Link>
        )}
        {!mine && tasks.every((t) => t.hamlet_id !== id) && <p className="text-stone-600">Chưa có việc chung nào sắp tới.</p>}
      </section>

      <section className="flex flex-col gap-2" data-testid="hamlet-news">
        <h2 className="text-lg font-extrabold">Mới trong ấp</h2>
        {rows.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Ấp mình chưa có tin mới. Bạn đăng tin đầu tiên nhé!</p>}
        {rows.map((r) => (
          <Link key={r.key} href={r.href} className="flex items-start gap-3 rounded-2xl bg-stone-50 p-3 active:bg-stone-100">
            <span className={`w-20 shrink-0 rounded-lg px-1.5 py-1 text-center text-sm font-extrabold ${r.tone}`}>{r.tag}</span>
            <span className="min-w-0">
              <b className="block leading-snug">{r.title}</b>
              <span className="text-sm text-stone-600">{r.sub}</span>
            </span>
          </Link>
        ))}
      </section>

      <section className="flex flex-col gap-2" data-testid="hamlet-members">
        <h2 className="text-lg font-extrabold">Bà con trong ấp</h2>
        <ul className="flex flex-col divide-y divide-stone-100 rounded-2xl bg-white">
          {members.slice(0, 40).map((x) => (
            <li key={x.id}>
              <Link href={x.id === userId ? "/ho-so" : `/nguoi/${x.id}`} className="flex min-h-14 items-center gap-3 px-3 py-2">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mint font-extrabold text-brand-dark" aria-hidden>
                  {initial(x.full_name)}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{x.full_name}{x.id === userId ? " (mình)" : ""}</b>
                  <span className="text-sm text-stone-600">
                    {ROLES.find((r) => r.value === x.role)?.icon} {ROLES.find((r) => r.value === x.role)?.title.split(" / ")[0]}
                    {x.vouch_count > 0 ? `, ${x.vouch_count} nhà biết` : ""}
                  </span>
                </span>
                <span aria-hidden className="text-stone-400">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {mine && (
        <ShareButton
          title={`Mời vào ${hamlet.name} trên Xì Xào`}
          text={`Bà con ${hamlet.name} vào Xì Xào để tìm người làm, đổi công, xem tin trong ấp nhé.`}
          path={`/moi/${hamlet.id}`}
          label="Mời nhà bên cạnh (gửi qua Zalo)"
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-mint px-4 text-lg font-extrabold text-brand-dark"
        />
      )}
      {mine && <p className="-mt-3 text-center text-stone-600">Mời nhà bên cạnh: người nhận bấm link là vào thẳng ấp mình.</p>}
    </div>
  );
}

export default function HamletPage({ params }: PageProps<"/ap/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <HamletContent params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
