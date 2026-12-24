import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { WORKER_COLUMNS, WorkerCard, type Worker } from "@/components/worker-card";
import { ROLES, todayVN } from "@/lib/constants";
import { distanceKm, formatDistance, rankByProximity } from "@/lib/geo";
import { getCurrentProfile } from "@/lib/supabase/server";
import { initial, loadHamlet, relationLabel, VOUCH_LIMIT } from "@/lib/xom";
import { unvouch } from "@/app/ap/actions";
import { VouchForm } from "./vouch-form";

type Person = Worker & { role: string | null; hamlet_id: string | null; created_at: string; is_banned: boolean };
type Vouch = { from_id: string; relations: string[]; created_at: string; v: { full_name: string | null; hamlet_id: string | null } | null };

/** Hồ sơ một người: bà con biết nhà (người thật, đàng hoàng) và sao (làm tốt không), kèm nút gọi. */
async function PersonContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (id === userId) redirect("/ho-so");

  const { data } = await supabase.from("profiles").select(`${WORKER_COLUMNS}, role, hamlet_id, created_at, is_banned`).eq("id", id).maybeSingle();
  const p = data as unknown as Person | null;
  if (!p || !p.full_name || p.is_banned) notFound();

  const [hamlet, vouchRes, mineRes, myCountRes, creditRes] = await Promise.all([
    loadHamlet(supabase, p.hamlet_id),
    supabase.from("vouches").select("from_id, relations, created_at, v:profiles!vouches_from_id_fkey(full_name, hamlet_id)").eq("to_id", id).order("created_at", { ascending: false }).limit(200),
    // Người mình biết, và người biết mình: để chỉ ra "người quen của mình" trong số người bảo lãnh
    supabase.from("vouches").select("from_id, to_id").or(`from_id.eq.${userId},to_id.eq.${userId}`).limit(200),
    supabase.from("vouches").select("to_id", { count: "exact", head: true }).eq("from_id", userId),
    supabase.rpc("community_credit_count", { p_user: id }),
  ]);
  const vouches = (vouchRes.data ?? []) as unknown as Vouch[];
  const myCircle = new Set((mineRes.data ?? []).map((r) => (r.from_id === userId ? r.to_id : r.from_id) as string));
  const known = vouches.filter((v) => v.from_id !== userId && (myCircle.has(v.from_id) || (!!profile?.hamlet_id && v.v?.hamlet_id === profile.hamlet_id)));
  const myVouch = vouches.find((v) => v.from_id === userId) ?? null;
  const eligible =
    (!!profile?.hamlet_id && profile.hamlet_id === p.hamlet_id) ||
    (profile?.lat != null && profile.lng != null && p.lat != null && p.lng != null && distanceKm({ lat: profile.lat, lng: profile.lng }, { lat: p.lat, lng: p.lng }) <= 5);
  const left = Math.max(0, VOUCH_LIMIT - (myCountRes.count ?? 0));

  const [ranked] = profile ? rankByProximity(profile, [p]) : [];
  const distance = ranked ? formatDistance(ranked.km, ranked.sameCommune) : null;
  const days = Math.max(0, Math.round((Date.parse(todayVN()) - Date.parse(p.created_at.slice(0, 10))) / 86400_000));
  const role = ROLES.find((r) => r.value === p.role);
  const quote = (known[0] ?? vouches[0]) as Vouch | undefined;

  return (
    <div className="flex flex-col gap-4">
      <Link href="/nguoi-lam" className="back"><Ico e="←" /> Người làm gần tôi</Link>
      <div className="flex items-center gap-4">
        <span className="flex h-19 w-19 shrink-0 items-center justify-center rounded-full border-3 border-brand bg-mint text-3xl font-extrabold text-brand-dark" aria-hidden>
          {initial(p.full_name)}
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-extrabold">{p.full_name}</h1>
          <p className="text-stone-600">
            {[role ? `${role.icon} ${role.title.split(" / ")[0]}` : null, hamlet?.name ?? p.commune, distance].filter(Boolean).join(", ")}
          </p>
          <p className="text-stone-600">{days < 30 ? `Mới vào app ${days || 1} ngày` : "Đã dùng app hơn 1 tháng"}{p.rating_count ? "" : ", chưa có sao"}</p>
        </div>
      </div>

      {Number(creditRes.data) > 0 && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-lg" data-testid="community-credit">
          <Ico e="🤝" /> Đã góp sức <b>{Number(creditRes.data)} việc chung</b> của ấp
        </p>
      )}

      <section className="flex flex-col gap-3 rounded-3xl bg-mint p-4" data-testid="vouch-box">
        <h2 className="text-xl leading-tight font-extrabold text-brand-dark">
          {vouches.length ? `${vouches.length} nhà quanh đây biết nhà này` : "Chưa có nhà nào xác nhận biết nhà này"}
        </h2>
        {vouches.length > 0 && (
          <div className="flex items-center" aria-hidden>
            {vouches.slice(0, 6).map((v) => (
              <span key={v.from_id} className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full border-3 border-mint bg-brand text-sm font-extrabold text-white">
                {initial(v.v?.full_name)}
              </span>
            ))}
          </div>
        )}
        {known.length > 0 && (
          <p className="text-lg">
            Có {known.slice(0, 2).map((v, i) => (
              <span key={v.from_id}>{i > 0 ? " và " : ""}<b>{v.v?.full_name ?? "Bà con"}</b></span>
            ))}
            {known.length > 2 ? ` cùng ${known.length - 2} người nữa` : ""} mà mình quen.
          </p>
        )}
        {quote && quote.relations.length > 0 && (
          <p className="text-stone-700">
            {quote.v?.full_name ?? "Bà con"} ghi: “{quote.relations.map(relationLabel).join(", ")}”.
          </p>
        )}
        {myVouch ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-white p-3">
            <p className="font-bold text-brand-dark"><Ico e="✅" /> Bạn đã xác nhận biết nhà này{myVouch.relations.length ? `: ${myVouch.relations.map(relationLabel).join(", ")}` : ""}.</p>
            <form action={unvouch}>
              <input type="hidden" name="to" value={p.id} />
              <button className="min-h-11 text-stone-600 underline">Rút lại</button>
            </form>
          </div>
        ) : eligible ? (
          <VouchForm to={p.id} name={p.full_name} left={left} current={null} />
        ) : (
          <p className="text-stone-700">Chỉ bà con cùng ấp hoặc ở gần trong 5 cây số mới xác nhận được.</p>
        )}
      </section>

      <WorkerCard worker={p} distance={distance} link={false} />

      <section className="rounded-2xl border border-stone-200 p-3">
        <p className="text-sm text-stone-600">Hai lớp tin cậy, khác nhau</p>
        <p><b>Biết nhà</b>: người thật, đàng hoàng, do hàng xóm nói.</p>
        <p><b>Sao</b>: làm có tốt không, do người đã thuê chấm.</p>
      </section>
    </div>
  );
}

export default function PersonPage({ params }: PageProps<"/nguoi/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <PersonContent params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
