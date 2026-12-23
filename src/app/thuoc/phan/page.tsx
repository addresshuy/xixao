import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { daysBetween, findCrop } from "@/lib/crops";
import { todayVN } from "@/lib/constants";
import { CONG_PER_UNIT, formatVND } from "@/lib/money";
import { vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { FERT_PLANS, FERTS, findFert, numVN, unitPrice } from "@/lib/thuoc";
import { loadInputPrices } from "@/lib/thuoc-load";
import { pickCrop, ThuocTop } from "../top";

type PlotRow = { id: string; name: string; crop: string; start_date: string; area: number | null; area_unit: keyof typeof CONG_PER_UNIT };

async function Content({ searchParams }: { searchParams: Promise<{ cay?: string; cong?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { cay, cong: congParam } = await searchParams;
  const farmer = profile?.role === "farmer";
  const { data } = farmer
    ? await supabase.from("plots").select("id, name, crop, start_date, area, area_unit").eq("owner_id", userId).eq("status", "growing").order("start_date", { ascending: false })
    : { data: [] };
  const plots = (data ?? []) as PlotRow[];
  const crop = findCrop(pickCrop(cay, plots))!;
  const plot = plots.find((p) => p.crop === crop.value);
  const plotCong = plot?.area != null ? Math.round(plot.area * CONG_PER_UNIT[plot.area_unit] * 10) / 10 : null;
  const asked = Number(String(congParam ?? "").replace(",", "."));
  const cong = Number.isFinite(asked) && asked > 0 ? Math.min(500, Math.round(asked * 10) / 10) : plotCong && plotCong > 0 ? plotCong : 1;
  const day = plot ? daysBetween(plot.start_date, todayVN()) : null;
  const prices = await loadInputPrices(supabase, { lat: profile?.lat ?? null, lng: profile?.lng ?? null, district: profile?.district ?? null });
  const kgPrice = (k: string) => unitPrice(k, prices).price / (findFert(k)?.kg ?? 50);

  const plan = FERT_PLANS[crop.value] ?? [];
  // Đợt đang tới: đợt đầu tiên chưa qua (cho trễ 5 ngày)
  const nowIdx = day == null ? -1 : plan.findIndex((s) => s.day + 5 >= day);
  const steps = plan.map((s, i) => {
    const items = s.items.map(([k, kg]) => {
      const money = kg * cong * kgPrice(k);
      return { k, name: findFert(k)?.name ?? k, kg: kg * cong, money };
    });
    const total = items.reduce((a, x) => a + x.money, 0);
    return { ...s, items, total, state: day == null ? null : i < nowIdx || nowIdx === -1 ? "done" : i === nowIdx ? "now" : "later" };
  });
  const grand = steps.reduce((a, s) => a + s.total, 0);
  const step = (n: number) => `/thuoc/phan?${new URLSearchParams({ cay: crop.value, cong: String(Math.max(0.5, Math.round((cong + n) * 10) / 10)) })}`;

  return (
    <>
      <ThuocTop tab="phan" crop={crop.value} title={`Bón phân cho ${crop.label.toLowerCase()}`} />
      <section className="flex items-center justify-between gap-2 rounded-2xl bg-white p-4 border border-stone-200">
        <div>
          <p className="text-stone-600">{plot ? plot.name : "Tính cho"}</p>
          <p className="text-xl font-bold" data-testid="fert-cong">{numVN(cong)} công{day != null ? `, ngày ${day}` : ""}</p>
        </div>
        <div className="flex gap-2">
          <Link href={step(cong > 1 ? -1 : -0.5)} scroll={false} aria-label="Bớt 1 công" className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-300 bg-white text-2xl font-bold">−</Link>
          <Link href={step(1)} scroll={false} aria-label="Thêm 1 công" className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-300 bg-white text-2xl font-bold">+</Link>
        </div>
      </section>
      <p className="text-stone-600">Lịch bón gợi ý, số ký tính cho {numVN(cong)} công (1 công = 1.000 m²)</p>
      {steps.map((s) => (
        <section key={s.name} className={`flex flex-col gap-2 rounded-2xl p-4 ${s.state === "now" ? "border-2 border-amber-400 bg-amber-50" : "bg-white"}`} data-testid="fert-step">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold">{s.name}</h2>
              <p className="text-stone-600">{s.when}</p>
            </div>
            {s.state === "now" && <span className="shrink-0 rounded-md bg-amber-400 px-2 py-1 text-sm font-bold text-stone-900">Bón đợt này</span>}
            {s.state === "done" && <span className="shrink-0 rounded-md bg-mint px-2 py-1 text-sm font-bold text-brand-dark">Đã qua</span>}
          </div>
          {s.items.map((x) => (
            <p key={x.k} className="flex justify-between gap-2 text-lg">
              <span>{x.name}</span>
              <b>{numVN(x.kg)} ký, {formatVND(Math.round(x.money / 1000) * 1000)}</b>
            </p>
          ))}
          <p className="flex justify-between border-t border-dashed border-stone-300 pt-2 text-lg">
            <span className="text-stone-600">Tiền phân đợt này</span>
            <b>{formatVND(Math.round(s.total / 1000) * 1000)}</b>
          </p>
          {plot && s.state === "now" && (
            <Link href={`/thuoc/ghi?${new URLSearchParams({ loai: "phan", mon: s.items[0].k, thua: plot.id, sl: String(Math.ceil(s.items[0].kg)) })}`} className="btn-soft">
              Ghi đã bón đợt này
            </Link>
          )}
        </section>
      ))}
      {steps.length > 0 && (
        <section className="flex items-center justify-between rounded-2xl bg-stone-900 p-4 text-white">
          <div>
            <p className="text-stone-300">Cả vụ, {numVN(cong)} công</p>
            <p className="text-2xl font-bold" data-testid="fert-total">{formatVND(Math.round(grand / 1000) * 1000)}</p>
          </div>
          {plot && <Link href={`/ruong-cua-toi/${plot.id}?mo=chi`} className="flex min-h-12 items-center rounded-xl bg-white px-4 font-bold text-stone-900">Xem Chi</Link>}
        </section>
      )}

      <h2 className="mt-2 text-xl font-bold">Giá phân quanh đây</h2>
      <div className="rounded-2xl bg-white px-4 border border-stone-200">
        {FERTS.map((f, i) => {
          const p = prices.find((x) => x.item === f.key);
          const pct = p?.prev_median ? Math.round(((p.median - p.prev_median) / p.prev_median) * 100) : null;
          return (
            <Link key={f.key} href={`/thuoc/gia?mon=${f.key}`} className={`flex min-h-14 items-center justify-between gap-2 ${i ? "border-t border-stone-100" : ""}`}>
              <span className="text-lg">{f.name}<span className="text-stone-600">, {f.pack}</span></span>
              <span className="flex items-baseline gap-2">
                <b className="text-lg">{vnd(p?.median ?? f.refPrice)}</b>
                {pct != null ? (
                  <span className={`text-sm font-bold ${pct > 0 ? "text-red-700" : pct < 0 ? "text-green-800" : "text-stone-600"}`}>{pct > 0 ? `▲ ${pct}%` : pct < 0 ? `▼ ${-pct}%` : "—"}</span>
                ) : (
                  !p && <span className="text-sm text-stone-500">ước</span>
                )}
              </span>
            </Link>
          );
        })}
      </div>
      <p className="text-sm text-stone-600">Lượng phân là gợi ý chung. Đất phèn, đất cát, hay cây xanh đậm thì bớt đạm. Giá do bà con báo trong 30 ngày, so với 30 ngày trước; chưa có ai báo thì là giá ước.</p>
    </>
  );
}

export default function FertPage({ searchParams }: PageProps<"/thuoc/phan">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams as Promise<{ cay?: string; cong?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
