import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ContactButtons } from "@/components/contact-buttons";
import { CropThumb } from "@/components/crop-thumb";
import { ListingCard, RequestCard } from "@/components/listing-card";
import { Loading } from "@/components/loading";
import { daysBetween, findCrop } from "@/lib/crops";
import { formatDateVN, nextStepFor, todayVN } from "@/lib/constants";
import { formatDistance } from "@/lib/geo";
import { formatQty } from "@/lib/market";
import { cropFilter, marketCropHref, marketCropInfo, marketKey, MARKET_KM, readKm, type Harvest } from "@/lib/market-crops";
import { AREA_UNITS } from "@/lib/plots";
import { cropFromParam, priceHref, trend, vnd, vnd100, type PriceDetail } from "@/lib/prices";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { toggleFollow } from "../../actions";
import { boardNear, openListings, openRequests, within } from "../../near";
import { AskHarvestButton } from "./ask-button";

type Search = { km?: string; tab?: string };
const TABS = ["ban", "sap-thu", "mua"] as const;
type Tab = (typeof TABS)[number];

/** Trang 1 nông sản trên chợ: giá TB 7 ngày + biểu đồ, rồi Đang bán / Sắp thu hoạch (thương lái) / Cần mua. */
async function CropContent({ params, searchParams }: { params: Promise<{ cay: string }>; searchParams: Promise<Search> }) {
  const key = cropFromParam((await params).cay);
  if (key.length > 40 || /[<>\n]/.test(key)) notFound();
  const info = marketCropInfo(key);
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const p = profile!;
  const sp = await searchParams;
  const buyer = p.role === "buyer";
  const canSeeHarvest = buyer || !!p.is_admin;
  const km = readKm(sp.km, buyer ? Math.min(50, Math.max(10, p.buy_radius_km ?? 30)) : 30);
  const kmParam = km == null ? "moi-noi" : String(km);
  const f = cropFilter(key);
  const mine = (crop: string, label: string) => marketKey(crop, label) === key;

  const [{ rows: ls, error }, { rows: rs }, board, { data: det }, { data: hv }] = await Promise.all([
    openListings(supabase, userId, f),
    openRequests(supabase, userId, f),
    boardNear(supabase, p, km),
    supabase.rpc("price_detail", {
      p_crop: key,
      p_lat: km == null ? null : p.lat,
      p_lng: km == null ? null : p.lng,
      p_km: km,
      p_district: km == null ? null : p.district,
    }),
    canSeeHarvest
      ? supabase.rpc("upcoming_harvests", { p_crop: f.crop, p_label: f.label, p_lat: km == null ? null : p.lat, p_lng: km == null ? null : p.lng, p_km: km })
      : Promise.resolve({ data: [] }),
  ]);
  const listings = within(p, ls.filter((l) => mine(l.crop, l.crop_label)), km);
  // Nông dân giỏi trong 30 km lên đầu
  const boost = (r: (typeof listings)[number]) => !!r.item.owner?.expert && r.km != null && r.km <= 30;
  const sellers = [...listings.filter(boost), ...listings.filter((r) => !boost(r))];
  const buyers = within(p, rs.filter((r) => mine(r.crop, r.crop_label)), km);
  const harvests = (hv ?? []) as Harvest[];
  const row = board.find((r) => r.crop === key);
  const t = row ? trend(row.median, row.prev_median) : null;
  const days = ((det ?? { days: [] }) as PriceDetail).days.slice(-7);

  const tab: Tab = TABS.includes(sp.tab as Tab) && (sp.tab !== "sap-thu" || canSeeHarvest) ? (sp.tab as Tab) : "ban";
  const tabs: { key: Tab; label: string; n: number }[] = [
    { key: "ban", label: "Đang bán", n: sellers.length },
    ...(canSeeHarvest ? [{ key: "sap-thu" as Tab, label: "Sắp thu", n: harvests.length }] : []),
    { key: "mua", label: "Cần mua", n: buyers.length },
  ];
  const followable = buyer && !!findCrop(key);
  const followed = followable && ((p.buy_crops ?? []) as string[]).includes(key);
  const today = todayVN();

  // Biểu đồ 7 ngày: cột cao theo giá, cột thấp nhất vẫn thấy được
  const max = Math.max(...days.map((x) => x.median), 1);
  const min = Math.min(...days.map((x) => x.median), max);
  const floor = Math.max(0, min - (max - min) * 0.5);
  const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const price = row?.median ?? row?.ask_median ?? null;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href={`/cho?km=${kmParam}`} className="back text-brand underline">← {buyer ? "Tìm hàng" : "Chợ"}</Link>
        <div className="mt-2 flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint">
            <CropThumb k={key} icon={info.icon} size="h-12 w-12" text="text-3xl" />
          </span>
          <h1 className="text-3xl font-extrabold text-brand">{info.label}</h1>
        </div>
      </div>

      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Phạm vi">
        {[...MARKET_KM, null].map((k) => (
          <Link
            key={String(k)}
            href={marketCropHref(key, { km: k == null ? "moi-noi" : k, tab: tab === "ban" ? undefined : tab })}
            scroll={false}
            aria-current={km === k ? "true" : undefined}
            className={`chip ${km === k ? "bg-brand! text-white!" : ""}`}
          >
            <span className="whitespace-nowrap">{k == null ? "🗺️ Mọi nơi" : `📍 ${k} km`}</span>
          </Link>
        ))}
      </nav>

      <section className="rounded-2xl bg-white p-4 shadow-sm" data-testid="crop-price">
        {price != null ? (
          <>
            <p className="text-stone-600">{row?.median != null ? "Giá trung bình 7 ngày" : "Giá chào bán 7 ngày"} {km == null ? "cả nước" : `quanh ${km} km`}</p>
            <p className="text-4xl font-extrabold text-brand">
              {vnd(price)}
              <span className="text-lg font-semibold text-stone-600">/ký</span>
            </p>
            {t && (
              <p className={`font-bold ${t.dir === "up" ? "text-green-800" : t.dir === "down" ? "text-red-800" : "text-stone-700"}`}>
                {t.text} so với tuần trước ({vnd(row!.prev_median!)})
              </p>
            )}
            {row?.low != null && row.high != null && row.high > row.low && (
              <p className="text-stone-700">Từ {vnd100(row.low)} đến {vnd100(row.high)}</p>
            )}
          </>
        ) : (
          <p className="text-lg">Tuần này chưa có giá {info.label.toLowerCase()} {km == null ? "" : "quanh đây"}.</p>
        )}
        {days.length > 1 && (
          <div className="mt-3">
            <div className="flex h-20 items-end gap-1.5" role="img" aria-label={`Giá từ ${vnd(days[0].median)} ngày ${ddmm(days[0].day)} đến ${vnd(days.at(-1)!.median)} ngày ${ddmm(days.at(-1)!.day)}`}>
              {days.map((x) => (
                <div key={x.day} className="flex-1 rounded-t bg-brand/80" style={{ height: `${Math.max(10, ((x.median - floor) / (max - floor)) * 100)}%` }} title={`${ddmm(x.day)}: ${vnd(x.median)}`} />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-sm text-stone-600">
              <span>{ddmm(days[0].day)}</span>
              <span>{ddmm(days.at(-1)!.day)}</span>
            </div>
          </div>
        )}
        <Link href={priceHref(key)} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand underline">Xem bảng giá 30 ngày ›</Link>
      </section>

      <div className="grid grid-cols-2 gap-2">
        {followable && (
          <form action={toggleFollow} className="contents">
            <input type="hidden" name="crop" value={key} />
            <button className="btn-soft" aria-pressed={followed}>
              {followed ? "⭐ Đã theo dõi" : "☆ Theo dõi"}
            </button>
          </form>
        )}
        {buyer && (
          <Link href={`/cho/can-mua/moi?loai=${encodeURIComponent(key)}`} className={`btn-primary text-center ${followable ? "" : "col-span-2"}`}>
            Đăng cần mua
          </Link>
        )}
        {p.role === "farmer" && (
          <>
            <Link href="/cho/ban" className="btn-primary text-center">🧺 Đăng bán</Link>
            <Link href={`/gia/bao?cay=${encodeURIComponent(key)}`} className="btn-soft text-center">📣 Báo giá</Link>
          </>
        )}
      </div>
      {followable && (
        <p className="-mt-2 text-stone-600">
          {followed ? "Có tin bán mới loại này quanh bạn, Xì Xào báo ngay." : "Theo dõi để được báo khi có người đăng bán loại này quanh bạn."}
        </p>
      )}

      <nav className="flex gap-1 rounded-full bg-mint p-1" aria-label="Xem">
        {tabs.map((x) => (
          <Link
            key={x.key}
            href={marketCropHref(key, { km: kmParam, tab: x.key === "ban" ? undefined : x.key })}
            scroll={false}
            aria-current={tab === x.key ? "page" : undefined}
            className={`flex min-h-12 flex-1 items-center justify-center rounded-full px-1 text-center font-bold ${tab === x.key ? "bg-brand text-white" : "text-brand-dark"}`}
          >
            {x.label} ({x.n})
          </Link>
        ))}
      </nav>

      {error && <p className="text-red-700">Chưa tải được. Bạn kéo xuống để thử lại.</p>}

      {tab === "ban" && (
        <>
          {sellers.length === 0 && (
            <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">
              Chưa ai đăng bán {info.label.toLowerCase()} {km == null ? "" : "quanh đây"}.
              {canSeeHarvest && harvests.length > 0 ? " Xem tab Sắp thu để giữ mối trước." : ""}
            </p>
          )}
          <ul className="flex flex-col gap-4">
            {sellers.map(({ item: l, km: d, sameCommune }) => (
              <li key={l.id}>
                <ListingCard
                  l={l}
                  distance={formatDistance(d, sameCommune)}
                  ownerName={l.owner?.full_name}
                  ownerRating={formatRating(l.owner?.rating_avg, l.owner?.rating_count)}
                  ownerExpert={!!l.owner?.expert}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === "sap-thu" && (
        <>
          <p className="text-stone-600">Vườn có ngày thu dự kiến trong 60 ngày tới. Chủ vườn đã đồng ý cho thương lái xem.</p>
          {harvests.length === 0 && (
            <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">Chưa có vườn {info.label.toLowerCase()} nào sắp thu {km == null ? "" : "quanh đây"}.</p>
          )}
          <ul className="flex flex-col gap-4" data-testid="harvests">
            {harvests.map((h) => {
              const left = daysBetween(today, h.harvest_date);
              const area = h.area != null ? `${String(Number(h.area)).replace(".", ",")} ${AREA_UNITS[h.area_unit]}` : null;
              return (
                <li key={h.id}>
                  <article className="card flex flex-col gap-2">
                    <div className="flex justify-between gap-2">
                      <p className="text-lg font-bold">
                        {h.owner_name ?? "Chủ vườn"}
                        {h.expert ? " 🌟" : ""}
                      </p>
                      <p className="shrink-0 text-stone-600">{h.km != null ? formatDistance(h.km, false) : h.commune}</p>
                    </div>
                    <p className="text-lg">
                      🧺 Dự kiến thu <b>{formatDateVN(h.harvest_date).toLowerCase()}</b>
                      {left > 0 ? ` (còn ${left} ngày)` : left === 0 ? " (hôm nay)" : ""}
                    </p>
                    <p className="flex flex-wrap gap-x-4 text-stone-800">
                      {h.expected_kg != null && <span>⚖️ Ước {formatQty(h.expected_kg)}</span>}
                      {area && <span>🌾 {area}</span>}
                      {h.variety && <span>🌱 {h.variety}</span>}
                      {h.commune && h.km != null && <span>📍 {h.commune}</span>}
                    </p>
                    <div className="flex flex-wrap items-start gap-2">
                      <AskHarvestButton plotId={h.id} />
                      <ContactButtons toId={h.owner_id} phone={h.phone} />
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {tab === "mua" && (
        <>
          {buyers.length === 0 && (
            <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">Chưa có thương lái nào cần mua {info.label.toLowerCase()} {km == null ? "" : "quanh đây"}.</p>
          )}
          <ul className="flex flex-col gap-4">
            {buyers.map(({ item: r, km: d, sameCommune }) => (
              <li key={r.id}>
                <RequestCard
                  r={r}
                  distance={formatDistance(d, sameCommune)}
                  buyerName={r.buyer?.full_name}
                  buyerRating={formatRating(r.buyer?.rating_avg, r.buyer?.rating_count)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default function CropMarketPage({ params, searchParams }: PageProps<"/cho/loai/[cay]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <CropContent params={params} searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </>
  );
}
