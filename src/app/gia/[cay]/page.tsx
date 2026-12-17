import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor, todayVN } from "@/lib/constants";
import { timeAgo } from "@/lib/feed";
import { loadBoard } from "@/lib/price-board";
import { cropFromParam, PRICE_DAYS, PRICE_KM, priceCrop, priceHref, SRC_LABEL, sourceNote, trend, vnd, vnd100, type PriceDetail } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { deleteMyReport, hideReport } from "../actions";

type Search = { xa?: string; "da-bao"?: string };

async function DetailContent({ params, searchParams }: { params: Promise<{ cay: string }>; searchParams: Promise<Search> }) {
  const cay = cropFromParam((await params).cay);
  const c = priceCrop(cay);
  if (!c) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const sp = await searchParams;
  const all = sp.xa === "tat-ca";
  const at = all ? null : profile;
  const [board, { data: det }, { data: mine }] = await Promise.all([
    loadBoard(supabase, profile, all),
    supabase.rpc("price_detail", {
      p_crop: cay,
      p_lat: at?.lat ?? null,
      p_lng: at?.lng ?? null,
      p_km: all ? null : PRICE_KM,
      p_district: at?.district ?? null,
    }),
    supabase.from("price_reports").select("id, price_per_kg, variety, report_date").eq("author_id", userId).eq("crop", cay).order("report_date", { ascending: false }).limit(1),
  ]);
  const r = board.find((x) => x.crop === cay);
  const d = (det ?? { days: [], recent: [] }) as PriceDetail;
  const t = r ? trend(r.median, r.prev_median) : null;
  const canReport = profile!.role === "farmer" || profile!.role === "buyer";
  const myToday = mine?.[0]?.report_date === todayVN() ? mine[0] : null;
  const max = Math.max(...d.days.map((x) => x.median), 1);
  const min = Math.min(...d.days.map((x) => x.median), max);
  const floor = Math.max(0, min - (max - min) * 0.5); // cột thấp nhất vẫn thấy được
  const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

  // Quản trị: tin báo gần đây có tên để ẩn tin sai
  const admin = profile!.is_admin
    ? ((await supabase.from("price_reports").select("id, price_per_kg, variety, commune, status, updated_at, author:profiles!price_reports_author_id_fkey(full_name, phone)").eq("crop", cay).order("updated_at", { ascending: false }).limit(30)).data ?? [])
    : [];

  return (
    <div className="flex flex-col gap-4">
      {sp["da-bao"] && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">✅ Cảm ơn bạn đã báo giá! Bà con quanh đây sẽ thấy.</p>}
      <div className="flex rounded-2xl bg-stone-100 p-1 font-semibold" role="group" aria-label="Phạm vi">
        <Link href={priceHref(cay)} aria-current={!all ? "true" : undefined} className={`flex-1 rounded-xl py-2 text-center ${!all ? "bg-white text-brand shadow-sm" : "text-stone-600"}`}>📍 Gần tôi</Link>
        <Link href={`${priceHref(cay)}?xa=tat-ca`} aria-current={all ? "true" : undefined} className={`flex-1 rounded-xl py-2 text-center ${all ? "bg-white text-brand shadow-sm" : "text-stone-600"}`}>🗺️ Cả nước</Link>
      </div>
      <section className="rounded-2xl bg-white p-4 shadow-sm" data-testid="price-summary">
        {r?.median != null ? (
          <>
            <p className="text-stone-600">Giá tham khảo {PRICE_DAYS} ngày qua</p>
            <p className="text-4xl font-extrabold text-brand">{vnd(r.median)}<span className="text-lg font-semibold text-stone-600">/ký</span></p>
            {r.low != null && r.high != null && r.high > r.low && <p className="text-lg">Từ {vnd100(r.low)} đến {vnd100(r.high)}</p>}
            <p className="text-stone-600">{sourceNote(r)}</p>
            {t && <p className={`mt-1 font-bold ${t.dir === "up" ? "text-green-800" : t.dir === "down" ? "text-red-800" : "text-stone-700"}`}>{t.text} so với tuần trước ({vnd(r.prev_median!)})</p>}
            {r.ask_median != null && <p className="mt-1 text-stone-700">Giá chào bán trên chợ: {vnd(r.ask_median)} ({r.ask_n} tin)</p>}
          </>
        ) : r?.ask_median != null ? (
          <>
            <p className="text-stone-600">Chưa ai báo giá mua. Giá chào bán trên chợ:</p>
            <p className="text-4xl font-extrabold text-stone-800">{vnd(r.ask_median)}<span className="text-lg font-semibold text-stone-600">/ký</span></p>
          </>
        ) : (
          <p className="text-lg">Chưa có giá {c.label.toLowerCase()} {all ? "" : "gần bạn "}trong {PRICE_DAYS} ngày qua.</p>
        )}
      </section>

      {canReport && (
        <div className="flex flex-col gap-2">
          <Link href={`/gia/bao?cay=${encodeURIComponent(cay)}`} className="btn-primary text-center">{myToday ? "✏️ Sửa giá tôi báo hôm nay" : "📣 Báo giá hôm nay"}</Link>
          {myToday && (
            <form action={deleteMyReport} className="flex items-center justify-between gap-2 rounded-2xl bg-stone-50 px-4 py-2">
              <span>Hôm nay bạn báo {vnd(myToday.price_per_kg)}{myToday.variety ? ` (${myToday.variety})` : ""}</span>
              <input type="hidden" name="id" value={myToday.id} />
              <button className="font-semibold text-red-700 underline">Xoá</button>
            </form>
          )}
        </div>
      )}

      {d.days.length > 1 && (
        <section aria-labelledby="bieu-do" className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 id="bieu-do" className="mb-2 text-lg font-bold">📈 Giá 30 ngày qua</h2>
          <div className="flex h-36 items-end gap-1" role="img" aria-label={`Giá từ ${vnd(d.days[0].median)} ngày ${ddmm(d.days[0].day)} đến ${vnd(d.days.at(-1)!.median)} ngày ${ddmm(d.days.at(-1)!.day)}`}>
            {d.days.map((x) => (
              <div key={x.day} className="flex-1 rounded-t bg-brand/80" style={{ height: `${Math.max(8, ((x.median - floor) / (max - floor)) * 100)}%` }} title={`${ddmm(x.day)}: ${vnd(x.median)}`} />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-sm text-stone-600">
            <span>{ddmm(d.days[0].day)} · {vnd(d.days[0].median)}</span>
            <span>{ddmm(d.days.at(-1)!.day)} · {vnd(d.days.at(-1)!.median)}</span>
          </div>
        </section>
      )}

      {d.recent.length > 0 && (
        <section aria-labelledby="moi-bao" className="flex flex-col gap-2">
          <h2 id="moi-bao" className="text-lg font-bold">🕑 Mới báo</h2>
          <ul className="flex flex-col gap-2" data-testid="price-recent">
            {d.recent.map((x, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm">
                <div className="min-w-0">
                  <p className="font-semibold">{SRC_LABEL[x.src]}{x.variety ? ` · ${x.variety}` : ""}</p>
                  <p className="text-sm text-stone-600">{x.commune ? `${x.commune} · ` : ""}{timeAgo(x.at)}</p>
                </div>
                <span className="shrink-0 text-xl font-bold">{vnd(x.price)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link href={`/cho/loai/${encodeURIComponent(cay)}`} className="block py-2 text-center font-semibold text-brand underline">🧺 Xem {c.label.toLowerCase()} đang bán trên chợ</Link>

      {admin.length > 0 && (
        <section className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-stone-300 p-3">
          <h2 className="font-bold">🛡️ Quản trị: tin báo giá</h2>
          {admin.map((a) => {
            const au = a.author as unknown as { full_name: string | null; phone: string | null } | null;
            return (
              <form key={a.id} action={hideReport} className="flex items-center justify-between gap-2 text-sm">
                <span className={a.status === "hidden" ? "line-through" : ""}>
                  {vnd(a.price_per_kg)} · {au?.full_name ?? au?.phone ?? "?"} · {a.commune ?? ""} · {timeAgo(a.updated_at)}
                </span>
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="hide" value={a.status === "hidden" ? "0" : "1"} />
                <button className="shrink-0 rounded-lg bg-stone-100 px-3 py-1 font-semibold">{a.status === "hidden" ? "Hiện" : "Ẩn"}</button>
              </form>
            );
          })}
        </section>
      )}
    </div>
  );
}

export default function CropPricePage({ params, searchParams }: PageProps<"/gia/[cay]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/gia" className="back text-green-800 underline">← Giá nông sản</Link>
        <Suspense fallback={<h1 className="mt-2 text-3xl font-bold text-brand">Giá</h1>}>
          <Title params={params} />
        </Suspense>
      </div>
      <Suspense fallback={<Loading />}>
        <DetailContent params={params} searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </div>
  );
}

async function Title({ params }: { params: Promise<{ cay: string }> }) {
  const c = priceCrop(cropFromParam((await params).cay));
  return <h1 className="mt-2 text-3xl font-bold text-brand">{c ? `${c.icon} Giá ${c.label.toLowerCase()}` : "Giá"}</h1>;
}
