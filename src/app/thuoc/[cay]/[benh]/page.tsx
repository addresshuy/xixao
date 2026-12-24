import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { findCrop } from "@/lib/crops";
import { formatMoneyShort } from "@/lib/money";
import { findPest, SAFETY } from "@/lib/pests";
import { vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { BANNED, drugsFor, numVN, unitPrice } from "@/lib/thuoc";
import { loadInputPrices } from "@/lib/thuoc-load";

const SORTS = [
  { key: "re", label: "Rẻ nhất" },
  { key: "cach-ly", label: "Cách ly ngắn" },
  { key: "it-doc", label: "Ít độc" },
] as const;

async function Content({ params, searchParams }: { params: Promise<{ cay: string; benh: string }>; searchParams: Promise<{ xep?: string }> }) {
  const { cay, benh } = await params;
  const p = findPest(cay, benh);
  const crop = findCrop(cay);
  if (!p || !crop) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { xep } = await searchParams;
  const sort = SORTS.find((s) => s.key === xep)?.key ?? "re";
  const prices = await loadInputPrices(supabase, { lat: profile?.lat ?? null, lng: profile?.lng ?? null, district: profile?.district ?? null });
  const drugs = drugsFor(p)
    .map((d) => {
      const u = unitPrice(d.key, prices);
      return { d, price: u.price, reported: u.reported, perCong: Math.round(u.price * d.perCong) };
    })
    .sort((a, b) => (sort === "cach-ly" ? a.d.phi - b.d.phi : sort === "it-doc" ? a.d.tox - b.d.tox || Number(!!b.d.gentle) - Number(!!a.d.gentle) : 0) || a.perCong - b.perCong);
  const when = p.treat.find((t) => /chỉ phun|khi/i.test(t)) ?? p.treat[0];
  const farmer = profile?.role === "farmer";

  return (
    <>
      <div>
        <Link href={`/thuoc?cay=${crop.value}`} className="back"><Ico e="←" /> Thuốc & phân, {crop.label}</Link>
        <h1 className="mt-1 text-3xl font-bold text-brand"><Ico e={p.icon} /> {p.name}</h1>
        <p className="mt-1 text-lg text-stone-700">{p.signs[0]}.</p>
        <Link href={`/so-tay/${crop.value}/${p.key}`} className="inline-flex min-h-11 items-center font-semibold text-green-800 underline">Xem ảnh thật, cách nhận biết ›</Link>
      </div>

      <section className="rounded-2xl bg-mint p-4">
        <h2 className="text-lg font-bold text-brand-dark">Khi nào mới cần dùng thuốc?</h2>
        <p className="mt-1 text-lg">{when}</p>
        {p.prevent[0] && <p className="mt-1 text-stone-700">Phòng trước: {p.prevent[0].charAt(0).toLowerCase() + p.prevent[0].slice(1)}.</p>}
      </section>

      {drugs.length > 0 ? (
        <>
          <p className="text-stone-600">Thuốc được phép dùng, giá bà con báo quanh đây</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Xếp theo">
            {SORTS.map((s) => (
              <Link
                key={s.key}
                href={`?xep=${s.key}`}
                aria-current={s.key === sort ? "true" : undefined}
                scroll={false}
                className="flex min-h-11 items-center rounded-full border border-stone-300 bg-white px-4 font-semibold aria-[current=true]:border-stone-900 aria-[current=true]:bg-stone-900 aria-[current=true]:text-white"
              >
                {s.label}
              </Link>
            ))}
          </div>
          {drugs.map(({ d, price, reported, perCong }) => (
            <section key={d.key} className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-stone-200" data-testid={`drug-${d.key}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-xl font-bold leading-tight">{d.form}</h2>
                  <p className="text-stone-600">VD tên bán: {d.brand}, {d.pack}</p>
                </div>
                {d.gentle && <span className="shrink-0 rounded-md bg-mint px-2 py-1 text-sm font-bold text-brand-dark">Ít hại thiên địch</span>}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-stone-50 p-2">
                  <p className="text-sm text-stone-600">Giá 1 {d.unit}</p>
                  <p className="text-lg font-bold">{vnd(price)}</p>
                  <p className="text-sm text-stone-600">{reported ? "bà con báo" : "giá ước"}</p>
                </div>
                <div className="rounded-xl bg-stone-50 p-2">
                  <p className="text-sm text-stone-600">1 công tốn</p>
                  <p className="text-lg font-bold">~{formatMoneyShort(perCong)}</p>
                  <p className="text-sm text-stone-600">{numVN(d.perCong)} {d.unit}</p>
                </div>
                <div className={`rounded-xl p-2 ${d.phi <= 7 ? "bg-green-50" : "bg-amber-50"}`}>
                  <p className="text-sm text-stone-600">Cách ly</p>
                  <p className="text-lg font-bold">{d.phi} ngày</p>
                  <p className="text-sm text-stone-600">trước khi thu</p>
                </div>
              </div>
              <p className="text-stone-800">{d.note}</p>
              <div className="grid grid-cols-2 gap-2">
                <Link href={`/thuoc/gia?mon=${d.key}`} className="flex min-h-12 items-center justify-center rounded-full bg-stone-100 px-3 font-semibold">So giá</Link>
                {farmer && (
                  <Link href={`/thuoc/ghi?${new URLSearchParams({ loai: "thuoc", mon: d.key, cay: crop.value, benh: p.key })}`} className="flex min-h-12 items-center justify-center rounded-full bg-mint px-3 font-semibold text-brand-dark">
                    Ghi lần phun
                  </Link>
                )}
              </div>
            </section>
          ))}
        </>
      ) : (
        <p className="rounded-2xl bg-white p-4 text-lg">Loại này chủ yếu phòng bằng cách chăm sóc. Xem cách xử lý trong sổ tay.</p>
      )}

      <section className="flex gap-3 rounded-2xl border-2 border-red-200 bg-red-50 p-4 text-red-950" data-testid="banned">
        <span className="text-2xl" aria-hidden>🚫</span>
        <div>
          <h2 className="text-lg font-bold">Đừng mua thuốc có các chất này</h2>
          <p>{BANNED.join(", ")} đã bị cấm ở Việt Nam. Đại lý còn bán thì báo cho xã.</p>
        </div>
      </section>
      <details className="rounded-2xl bg-white p-4">
        <summary className="cursor-pointer text-lg font-bold"><Ico e="⚠" /> An toàn khi pha, phun thuốc</summary>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-6">
          {SAFETY.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </details>
      {p.spray && farmer && (
        <Link href="/dang-viec?loai=phun_thuoc" className="btn-soft"><Ico e="👥" /> Thuê người phun thuốc</Link>
      )}
      <p className="text-sm text-stone-600">Liều và số ngày ngưng thuốc là mức thường gặp trên nhãn. Luôn đọc nhãn trên chai, gói trước khi pha. Bệnh nặng thì hỏi cán bộ khuyến nông xã.</p>
    </>
  );
}

export default function DrugsPage({ params, searchParams }: PageProps<"/thuoc/[cay]/[benh]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Suspense fallback={<Loading />}>
        <Content params={params} searchParams={searchParams as Promise<{ xep?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
