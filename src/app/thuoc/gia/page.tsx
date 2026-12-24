import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { formatDateVN } from "@/lib/constants";
import { vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { findInput, INPUT_ITEMS, type InputItem } from "@/lib/thuoc";
import { INPUT_KM, loadInputPrices, loadShops } from "@/lib/thuoc-load";
import { pickCrop, ThuocTop } from "../top";
import { InputReportForm } from "./report-form";

function ago(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "báo hôm nay" : d === 1 ? "báo hôm qua" : d < 7 ? `báo ${d} ngày trước` : `báo ngày ${formatDateVN(iso.slice(0, 10))}`;
}

function Chips({ items, cur, title }: { items: InputItem[]; cur: string; title: string }) {
  return (
    <div>
      <p className="mb-1 font-semibold text-stone-600">{title}</p>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {items.map((i) => (
          <Link
            key={i.key}
            href={`/thuoc/gia?mon=${i.key}`}
            scroll={false}
            aria-current={i.key === cur ? "true" : undefined}
            className="flex min-h-11 shrink-0 items-center rounded-full border border-stone-300 bg-white px-4 font-semibold aria-[current=true]:border-brand aria-[current=true]:bg-brand aria-[current=true]:text-white"
          >
            {i.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ mon?: string; cay?: string; "da-bao"?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const sp = await searchParams;
  const at = { lat: profile?.lat ?? null, lng: profile?.lng ?? null, district: profile?.district ?? null };
  const prices = await loadInputPrices(supabase, at);
  // Mặc định: món bà con hay báo nhất, không có thì thuốc đầu danh sách
  const top = [...prices].sort((a, b) => b.reporters - a.reporters)[0]?.item;
  const item = findInput(sp.mon ?? "") ?? findInput(top ?? "") ?? INPUT_ITEMS[0];
  const shops = await loadShops(supabase, item.key, at);
  const p = prices.find((x) => x.item === item.key);
  const diff = p?.prev_median != null ? p.median - p.prev_median : null;
  const canReport = profile?.role === "farmer" || profile?.role === "buyer" || profile?.role === "service";
  // Món đã có giá báo lên đầu hàng chip
  const has = new Set(prices.map((x) => x.item));
  const order = (xs: InputItem[]) => [...xs].sort((a, b) => Number(has.has(b.key)) - Number(has.has(a.key)));

  return (
    <>
      <ThuocTop tab="gia" crop={pickCrop(sp.cay, null)} title="Giá thuốc, phân quanh đây" chips={false} />
      {sp["da-bao"] && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark" role="status"><Ico e="✅" /> Cảm ơn bạn đã báo giá. Bà con quanh đây sẽ thấy.</p>}
      <Chips title="Thuốc" items={order(INPUT_ITEMS.filter((i) => i.kind === "thuoc"))} cur={item.key} />
      <Chips title="Phân bón" items={order(INPUT_ITEMS.filter((i) => i.kind === "phan"))} cur={item.key} />

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-stone-200" data-testid="input-summary">
        <div>
          <h2 className="text-xl font-bold">{item.label}</h2>
          <p className="text-stone-600">{item.sub}</p>
        </div>
        {p ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-green-50 p-3">
                <p className="text-sm text-green-900">Rẻ nhất quanh {INPUT_KM} cây số</p>
                <p className="text-2xl font-bold text-green-900">{vnd(p.low)}</p>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <p className="text-sm text-stone-600">Trung bình 30 ngày</p>
                <p className="text-2xl font-bold">{vnd(p.median)}</p>
              </div>
            </div>
            <p className="text-stone-600">
              {p.reporters} người báo giá,{" "}
              {diff == null ? "chưa có giá tháng trước" : diff === 0 ? "giữ giá so với tháng trước" : `${diff > 0 ? "tăng" : "giảm"} ${vnd(Math.abs(diff))} so với tháng trước`}
            </p>
          </>
        ) : (
          <p className="rounded-xl bg-amber-50 p-3 text-amber-950">
            Chưa có ai quanh đây báo giá món này. Giá ước: <b>{vnd(item.refPrice)}</b> / {item.unit}. Mua rồi thì báo giúp bà con nhé.
          </p>
        )}
      </section>

      {shops.length > 0 && (
        <>
          <h2 className="text-xl font-bold">Đại lý bà con đã mua</h2>
          <div className="flex flex-col gap-2" data-testid="input-shops">
            {shops.map((s, i) => (
              <div key={`${s.shop}-${i}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 border border-stone-200">
                <div className="min-w-0">
                  <p className="text-lg font-semibold">{s.shop}</p>
                  <p className="text-stone-600">{s.commune ? `${s.commune}, ` : ""}{ago(s.last_at)}{s.reporters > 1 ? `, ${s.reporters} người` : ""}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-lg font-bold">{vnd(s.price)}</p>
                  {i === 0 && shops.length > 1 && <p className="text-sm font-bold text-green-800">Rẻ nhất</p>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <Link href={`/cho/vat-tu?q=${encodeURIComponent(item.label)}`} className="btn-line"><Ico e="🏪" /> Coi đại lý đang bán {item.label}</Link>
      {canReport && <InputReportForm key={item.key} item={item.key} label={item.label} unit={item.unit} />}
      <p className="text-sm text-stone-600">Giá do bà con báo sau khi mua, không phải đại lý tự đăng. Không hiện tên người báo.</p>
    </>
  );
}

export default function InputPricePage({ searchParams }: PageProps<"/thuoc/gia">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams as Promise<{ mon?: string; cay?: string; "da-bao"?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
