import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { alertFacts, AlertStatus } from "@/components/alert-card";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ShareButton } from "@/components/share-button";
import { ALERT_COLUMNS, ALERT_CONFIRMS, ALERT_NEAR_KM, ALERT_WIDE_KM, alertKind, type Alert } from "@/lib/alerts";
import { postPhotoUrl, timeAgo } from "@/lib/feed";
import { isNear } from "@/lib/outbreaks";
import { getCurrentProfile } from "@/lib/supabase/server";
import { deleteAlert, hideAlert } from "../actions";
import { VoteForm } from "./vote-form";

async function AlertDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string; gop?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sp = await searchParams;
  const [{ data }, { data: vote }] = await Promise.all([
    supabase.from("alerts").select(ALERT_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("alert_votes").select("yes, measure").eq("alert_id", id).eq("user_id", userId).maybeSingle(),
  ]);
  const a = data as unknown as Alert | null;
  if (!a) notFound();
  const { data: author } = await supabase.from("profiles").select("full_name").eq("id", a.author_id).maybeSingle();
  const k = alertKind(a.kind)!;
  const own = a.author_id === userId;
  const live = a.status !== "hidden" && !expired(a.expires_at);
  const near = !!profile && isNear(profile, a, ALERT_NEAR_KM);
  const facts = alertFacts(a);

  return (
    <article className="flex flex-col gap-4">
      {sp.moi && (
        <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">
          Đã báo cho bà con trong {ALERT_NEAR_KM} cây số. Khi đủ {ALERT_CONFIRMS} nhà cùng báo, app báo cho cả vùng {ALERT_WIDE_KM} cây số.
        </p>
      )}
      {sp.gop && (
        <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">
          Gần bạn đã có nhà báo chuyện này. App ghi thêm bạn vào tin này như một nhà cùng báo.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 font-bold ${k.tone}`}><Ico e={k.icon} /> {k.label}</span>
        <AlertStatus a={a} />
      </div>
      {facts && <h1 className="text-2xl font-extrabold leading-tight">{facts}</h1>}
      {a.body && <p className={facts ? "text-lg" : "text-2xl font-extrabold leading-tight"}>{a.body}</p>}
      {a.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={postPhotoUrl(a.photo)} alt="Ảnh bà con chụp" className="max-h-96 w-full rounded-2xl object-cover" />
      )}
      <p className="text-stone-600">
        {own ? "Bạn" : (author?.full_name ?? "Bà con")} báo, {a.commune ?? "Không rõ xã"}, {timeAgo(a.created_at)}
        <br />
        {live ? `Tin còn tới ${untilVN(a.expires_at)}` : "Tin đã hết hạn"}
      </p>

      <div className="flex items-center gap-3 rounded-2xl bg-stone-50 p-3" aria-label="Số nhà xác nhận">
        <span className="h-3 flex-1 overflow-hidden rounded-full bg-stone-200">
          <span className={`block h-full rounded-full ${a.status === "confirmed" ? "bg-brand" : "bg-amber-500"}`} style={{ width: `${Math.min(100, Math.round((a.yes_count / ALERT_CONFIRMS) * 100))}%` }} />
        </span>
        <b data-testid="alert-counts">{a.yes_count} nhà thấy, {a.no_count} không thấy</b>
      </div>

      {live && !own && near && <VoteForm id={a.id} salt={a.kind === "man"} mine={vote ? vote.yes : null} />}
      {live && !own && !near && <p className="text-stone-600">Chỉ bà con trong {ALERT_NEAR_KM} cây số mới xác nhận được tin này.</p>}
      {vote?.measure != null && <p className="text-stone-600">Bạn đã ghi độ mặn chỗ mình: {String(vote.measure).replace(".", ",")} phần ngàn</p>}

      {a.kind === "man" && (
        <Link href="/bao-nhanh/do-man" className="flex min-h-12 items-center justify-between rounded-2xl bg-sky-50 px-4 font-semibold text-sky-900">
          <Ico e="🌊" /> Xem độ mặn theo ấp <span aria-hidden>›</span>
        </Link>
      )}
      {a.kind === "sau" && a.crop && a.pest_key && (
        <Link href={`/so-tay/${a.crop}/${a.pest_key}`} className="flex min-h-12 items-center justify-between rounded-2xl bg-red-50 px-4 font-semibold text-red-900">
          <Ico e="📖" /> Cách phòng trị trong Sổ tay <span aria-hidden>›</span>
        </Link>
      )}
      {a.kind === "gia" && a.crop && (
        <Link href={`/gia/${encodeURIComponent(a.crop)}`} className="flex min-h-12 items-center justify-between rounded-2xl bg-orange-50 px-4 font-semibold text-orange-900">
          <Ico e="💹" /> Xem giá tham khảo quanh đây <span aria-hidden>›</span>
        </Link>
      )}
      {live && <ShareButton title={`${k.icon} ${k.label}`} text={`${k.label}: ${a.body ?? facts ?? ""}`} path={`/bao-nhanh/${a.id}`} label="Gửi cho người nhà (Zalo...)" />}
      {own && (
        <form action={deleteAlert}>
          <input type="hidden" name="id" value={a.id} />
          <button className="w-full py-2 text-red-700 underline">Gỡ tin này</button>
        </form>
      )}
      {profile?.is_admin && !own && (
        <form action={hideAlert} className="rounded-2xl bg-stone-100 p-3">
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="hide" value={a.status === "hidden" ? "0" : "1"} />
          <button className="font-semibold text-stone-800 underline">{a.status === "hidden" ? "Quản trị: hiện lại tin" : "Quản trị: ẩn tin sai"}</button>
        </form>
      )}
    </article>
  );
}

function expired(iso: string) {
  return new Date(iso).getTime() <= Date.now();
}

/** "20:42 ngày 19/12" (Intl vi-VN in ra "20:42 19-12", dễ đọc nhầm). */
function untilVN(iso: string) {
  const parts = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const v = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return `${v("hour")}:${v("minute")} ngày ${v("day")}/${v("month")}`;
}

export default function AlertPage({ params, searchParams }: PageProps<"/bao-nhanh/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/bao-nhanh" className="back"><Ico e="←" /> Báo nhanh quanh xóm</Link>
      <Suspense fallback={<Loading />}>
        <AlertDetail params={params} searchParams={searchParams as Promise<{ moi?: string; gop?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
