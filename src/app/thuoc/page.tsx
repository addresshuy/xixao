import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { PestThumb } from "@/components/pest-thumb";
import { daysBetween, findCrop } from "@/lib/crops";
import { todayVN } from "@/lib/constants";
import { formatMoneyShort } from "@/lib/money";
import { KIND_LABEL, pestsNow, pestsOf } from "@/lib/pests";
import { loadReports, outbreaksFor, OUTBREAK_DAYS } from "@/lib/outbreaks";
import { getCurrentProfile } from "@/lib/supabase/server";
import { drugsFor, unitPrice } from "@/lib/thuoc";
import { loadInputPrices } from "@/lib/thuoc-load";
import { pickCrop, ThuocTop } from "./top";

async function Content({ searchParams }: { searchParams: Promise<{ cay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { cay } = await searchParams;
  const { data: plots } =
    profile?.role === "farmer"
      ? await supabase.from("plots").select("id, name, crop, start_date").eq("owner_id", userId).eq("status", "growing").order("start_date", { ascending: false })
      : { data: [] as { id: string; name: string; crop: string; start_date: string }[] };
  const crop = findCrop(pickCrop(cay, plots))!;
  const at = { lat: profile?.lat ?? null, lng: profile?.lng ?? null, district: profile?.district ?? null, commune: profile?.commune ?? null };
  const [prices, reports] = await Promise.all([loadInputPrices(supabase, at), loadReports(supabase, [crop.value])]);
  const nearby = outbreaksFor(crop.value, at, reports, userId);
  const hot = new Set(nearby.map((o) => o.pest.key));
  // Thửa đang trồng loại này: sâu bệnh đúng giai đoạn lên đầu
  const plot = plots?.find((p) => p.crop === crop.value);
  const day = plot ? daysBetween(plot.start_date, todayVN()) : null;
  const now = new Set(day != null ? pestsNow(crop.value, day).map((p) => p.key) : []);
  const list = pestsOf(crop.value)
    .map((p) => {
      const costs = drugsFor(p).map((d) => Math.round(unitPrice(d.key, prices).price * d.perCong));
      return { p, n: costs.length, low: costs.length ? Math.min(...costs) : null, high: costs.length ? Math.max(...costs) : null };
    })
    .sort((a, b) => Number(hot.has(b.p.key)) - Number(hot.has(a.p.key)) || Number(now.has(b.p.key)) - Number(now.has(a.p.key)));

  return (
    <>
      <ThuocTop tab="sau" crop={crop.value} title="Thuốc & phân" />
      {nearby.length > 0 ? (
        <Link href={`/thuoc/${crop.value}/${nearby[0].pest.key}`} className="flex gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-950" data-testid="thuoc-alert">
          <span className="text-2xl" aria-hidden><Ico e="⚠" /></span>
          <span>
            <b className="block text-lg">{nearby[0].pest.name} đang có quanh đây</b>
            <span>{nearby[0].count} người báo trong {OUTBREAK_DAYS} ngày qua.{plot ? ` ${plot.name} đang ngày ${day}, nên thăm đồng sáng sớm.` : " Nên thăm đồng sáng sớm."}</span>
          </span>
        </Link>
      ) : plot ? (
        <p className="rounded-2xl bg-mint p-4 text-brand-dark">
          <Ico e="🌱" /> <b>{plot.name}</b> đang ngày {day}. Sâu bệnh hay gặp lúc này có dấu <b>Đúng lúc</b>.
        </p>
      ) : null}
      <p className="text-stone-600">Sâu bệnh hay gặp trên {crop.label.toLowerCase()}, chạm để xem thuốc, giá</p>
      <div className="flex flex-col gap-2">
        {list.map(({ p, n, low, high }) => (
          <Link key={p.key} href={`/thuoc/${crop.value}/${p.key}`} className="flex min-h-20 items-center gap-3 rounded-2xl bg-white px-4 py-3 border border-stone-200" data-testid={`thuoc-pest-${p.key}`}>
            <PestThumb k={p.key} icon={p.icon} />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <b className="text-lg leading-tight">{p.name}</b>
                {hot.has(p.key) && <span className="rounded-md bg-red-700 px-1.5 text-sm font-bold text-white">Xóm đang báo</span>}
                {!hot.has(p.key) && now.has(p.key) && <span className="rounded-md bg-amber-200 px-1.5 text-sm font-bold text-amber-950">Đúng lúc</span>}
              </span>
              <span className="block text-stone-600">
                {KIND_LABEL[p.kind]}, {n ? `${n} loại thuốc trị được` : "chủ yếu phòng, ít dùng thuốc"}
              </span>
              {low != null && high != null && (
                <span className="block font-bold">
                  {low === high ? formatMoneyShort(low) : `${formatMoneyShort(low).replace(" ngàn", "")}–${formatMoneyShort(high)}`}
                  <span className="font-normal text-stone-600"> / công / lần</span>
                </span>
              )}
            </span>
            <span className="text-2xl text-stone-400" aria-hidden>›</span>
          </Link>
        ))}
      </div>
      <p className="text-sm text-stone-600">Tiền thuốc tính theo giá bà con báo quanh đây, chưa có thì theo giá ước. Luôn đọc nhãn thuốc trước khi pha.</p>
    </>
  );
}

export default function ThuocPage({ searchParams }: PageProps<"/thuoc">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams as Promise<{ cay?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
