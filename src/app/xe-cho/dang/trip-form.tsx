"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { Review, type ReviewRow } from "@/components/review";
import { formatDateFull } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
import { TRIP_TIMES } from "@/lib/haul";
import { postTrip, type HaulState } from "../actions";

export type TripPrefill = {
  listing: string | null;
  /** Đơn bán của đại lý cần giao. */
  sale: string | null;
  /** Đơn mua cần đi lấy, gộp một chuyến; replace: chuyến cũ được thay. */
  pickups: string[];
  replace: string | null;
  price?: string;
  goods: string;
  quantity: string;
  from: string;
  to: string;
  date: string;
  hint: { n: number; min: number | null; max: number | null } | null;
};

const k = (n: number) => `${Math.round(n / 1000).toLocaleString("vi-VN")} ngàn`;

/** Đăng chuyến cần xe chở: hàng gì, bao nhiêu, lấy ở đâu, giao tới đâu, ngày nào. Giá tự thỏa. */
export function TripForm({ p, today }: { p: TripPrefill; today: string }) {
  const [state, action, pending] = useFormAction<HaulState>(postTrip, null);
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const readBack = (fd: FormData): ReviewRow[] => {
    const get = (key: string) => String(fd.get(key) ?? "").trim();
    const date = get("trip_date");
    const qty = get("quantity");
    const price = get("price");
    return [
      { label: "Chở hàng gì", value: get("goods"), big: true },
      { label: "Khoảng", value: qty && (/^[\d.,]+$/.test(qty) ? `${qty} ký` : qty) },
      { label: "Lấy hàng ở", value: get("from_place") },
      { label: "Giao tới", value: get("to_place") },
      { label: "Ngày chở", value: date && `${get("trip_time")}, ${formatDateFull(date).toLowerCase()} (${lunarShort(date)})` },
      { label: "Cần thêm", value: [fd.get("need_helper") && "Phụ bốc xếp", fd.get("need_cover") && "Có bạt che nắng mưa"].filter(Boolean).join("\n") },
      { label: "Giá muốn trả", value: price ? (/^[\d.,]+$/.test(price) ? `${price} ngàn` : price) : "Thoả thuận" },
      { label: "Ghi thêm", value: get("note") },
    ];
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (!rows) return setRows(readBack(fd));
        startTransition(() => action(fd));
      }}
      aria-label="Tìm xe chở hàng"
    >
      {rows && (
        <Review rows={rows} submit="Đăng tìm xe" pending={pending} error={state?.error} onEdit={() => setRows(null)}>
          <p className="text-stone-600">Người có xe quanh đây sẽ được báo ngay.</p>
        </Review>
      )}
      <div hidden={!!rows} className="flex flex-col gap-5 [&[hidden]]:hidden">
      <input type="hidden" name="listing" value={p.listing ?? ""} />
      <input type="hidden" name="sale" value={p.sale ?? ""} />
      <input type="hidden" name="giao" value={p.pickups.join(",")} />
      <input type="hidden" name="thay" value={p.replace ?? ""} />
      {p.pickups.length > 0 && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Tin này người có xe nào cũng đọc được, nên chỉ ghi xã. Hẹn được xe rồi, người chở mới thấy tên, số của chủ ruộng.</p>}
      {p.sale && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Người có xe nào cũng đọc được tin này, nên chỉ ghi ấp, xã. Tên và số của khách, bạn nói khi họ gọi.</p>}
      <label className="flex flex-col gap-1">
        <span className="label">Hàng gì</span>
        <input name="goods" className="input" defaultValue={p.goods} placeholder="VD: Khoai lang 24 bao" maxLength={80} required />
      </label>
      <label className="flex flex-col gap-1">
        <span className="label">Khoảng bao nhiêu</span>
        <input name="quantity" className="input" defaultValue={p.quantity} placeholder="VD: 1,2 tấn hoặc 600" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="label"><Ico e="📍" /> Lấy hàng ở đâu</span>
        <input name="from_place" className="input" defaultValue={p.from} placeholder="VD: Ruộng nhà tôi, ấp Phú Hòa" maxLength={120} required />
      </label>
      <label className="flex flex-col gap-1">
        <span className="label"><Ico e="🏠" /> Giao tới đâu</span>
        <input name="to_place" className="input" defaultValue={p.to} placeholder="VD: Bách hoá Cô Ba, chợ xã" maxLength={120} required />
      </label>
      <div>
        <label className="label" htmlFor="trip_date">Ngày chở</label>
        <DateQuick id="trip_date" name="trip_date" today={today} defaultValue={p.date} required />
      </div>
      <fieldset>
        <legend className="label">Giờ nào</legend>
        <div className="flex flex-wrap gap-2">
          {TRIP_TIMES.map((t, i) => (
            <label key={t} className="chip cursor-pointer has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="radio" name="trip_time" value={t} defaultChecked={i === 1} className="sr-only" />
              {t}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="label">Cần thêm</legend>
        <label className="flex min-h-13 items-center gap-3 rounded-2xl bg-stone-50 px-3 text-lg">
          <input type="checkbox" name="need_helper" className="h-6 w-6 accent-brand" /> Phụ bốc xếp
        </label>
        <label className="flex min-h-13 items-center gap-3 rounded-2xl bg-stone-50 px-3 text-lg">
          <input type="checkbox" name="need_cover" className="h-6 w-6 accent-brand" /> Có bạt che nắng mưa
        </label>
      </fieldset>
      {p.hint && p.hint.n > 0 && p.hint.min != null && p.hint.max != null && (
        <p className="rounded-2xl bg-amber-50 p-3 text-lg" data-testid="haul-hint">
          <Ico e="💡" /> Chuyến quanh đây đã chở giá <b>{p.hint.min === p.hint.max ? k(p.hint.min) : `${k(p.hint.min)} tới ${k(p.hint.max)}`}</b> một chuyến ({p.hint.n} chuyến, 3 tháng qua).
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className="label">Giá bạn muốn trả (không bắt buộc)</span>
        <input name="price" inputMode="decimal" className="input" defaultValue={p.price} placeholder="VD: 500 ngàn" />
        <span className="text-stone-600">Bạn và tài xế tự thỏa giá, tự trả với nhau. App không thu tiền.</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="label">Ghi thêm</span>
        <textarea name="note" className="input min-h-20" maxLength={500} placeholder="VD: Đường đất, xe nhỏ mới vô tới bờ ruộng" />
      </label>
      <button disabled={pending} className="btn-primary">Xem lại rồi đăng</button>
      </div>
    </form>
  );
}
