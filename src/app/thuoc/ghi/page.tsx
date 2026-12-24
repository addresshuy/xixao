import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { cropOf } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { CONG_PER_UNIT } from "@/lib/money";
import { pestsOf } from "@/lib/pests";
import { getCurrentProfile } from "@/lib/supabase/server";
import { DRUGS, drugsFor, FERTS, unitPrice } from "@/lib/thuoc";
import { loadInputPrices } from "@/lib/thuoc-load";
import { treats } from "@/lib/drug-search";
import type { DrugItem, OwnDrug } from "./drug-picker";
import { LogForm, type LogItem, type LogPlot } from "./log-form";

type Sp = { loai?: string; mon?: string; cay?: string; benh?: string; thua?: string; sl?: string };

async function Content({ searchParams }: { searchParams: Promise<Sp> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/thuoc");
  const sp = await searchParams;
  const { data } = await supabase
    .from("plots")
    .select("id, name, crop, crop_name, crop_icon, harvest_date, area, area_unit, start_date")
    .eq("owner_id", userId)
    .eq("status", "growing")
    .order("start_date", { ascending: false });
  const rows = data ?? [];
  if (!rows.length)
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
        <p className="text-lg">Bạn chưa có thửa nào đang trồng. Thêm thửa trước rồi ghi lần phun, bón nhé.</p>
        <Link href="/ruong-cua-toi/them" className="btn-primary"><Ico e="➕" /> Thêm thửa</Link>
      </div>
    );
  const plots: LogPlot[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    crop: r.crop,
    cropLabel: cropOf(r).label,
    harvest: r.harvest_date,
    harvestLabel: formatDateVN(r.harvest_date),
    cong: r.area != null ? Math.round(Number(r.area) * CONG_PER_UNIT[r.area_unit as keyof typeof CONG_PER_UNIT] * 10) / 10 : null,
    pests: pestsOf(r.crop).map((p) => ({ key: p.key, name: p.name, drugs: drugsFor(p).map((d) => d.key) })),
  }));
  // Thuốc ngoài danh mục đã ghi trước đây, để lần sau chạm lại
  const { data: past } = await supabase
    .from("plot_inputs")
    .select("item_label, unit, phi_days")
    .eq("owner_id", userId)
    .eq("item", "khac")
    .order("created_at", { ascending: false })
    .limit(50);
  const own: OwnDrug[] = [...new Map((past ?? []).map((x) => [x.item_label as string, { name: x.item_label as string, unit: x.unit as string, phi: x.phi_days as number }])).values()];
  const drugs: DrugItem[] = DRUGS.map((d) => ({ key: d.key, brand: d.brand, active: d.active, unit: d.unit, phi: d.phi, note: d.note, treats: treats(d) }));
  const prices = await loadInputPrices(supabase, { lat: profile.lat ?? null, lng: profile.lng ?? null, district: profile.district ?? null });
  const items: LogItem[] = [
    ...DRUGS.map((d) => ({ key: d.key, kind: "thuoc" as const, label: `${d.brand} (${d.active})`, unit: d.unit, price: unitPrice(d.key, prices).price, perCong: d.perCong, phi: d.phi })),
    ...FERTS.map((f) => ({ key: f.key, kind: "phan" as const, label: f.name, unit: "kg", price: unitPrice(f.key, prices).price / f.kg, perCong: 0, phi: 0 })),
  ];
  const plot = plots.find((p) => p.id === sp.thua) ?? plots.find((p) => p.crop === sp.cay) ?? plots[0];
  const kind = sp.loai === "phan" ? "phan" : "thuoc";
  const item = items.some((i) => i.key === sp.mon && i.kind === kind) ? sp.mon! : "";
  const pest = plot.pests.some((p) => p.key === sp.benh) ? sp.benh! : "";
  const qty = sp.sl && /^\d+([.,]\d)?$/.test(sp.sl) ? sp.sl : "";
  return <LogForm plots={plots} items={items} drugs={drugs} own={own} today={todayVN()} init={{ plot: plot.id, kind, item, pest, qty }} />;
}

export default function LogPage({ searchParams }: PageProps<"/thuoc/ghi">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/thuoc" className="back"><Ico e="←" /> Thuốc & phân</Link>
        <h1 className="mt-1 text-3xl font-bold text-brand"><Ico e="📝" /> Ghi lần phun, bón</h1>
        <p className="text-stone-600">Ghi lại để biết ngày được thu hoạch, tính tiền vào Chi, và cho người mua thấy mình làm minh bạch.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams as Promise<Sp>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
