"use client";

import { Ico } from "@/components/ico";
import { useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { MoneyField } from "@/components/number-field";
import { localPhone } from "@/lib/constants";
import type { MoneyUnit } from "@/lib/money";
import { SHIP_WAYS, type Sale, type ShipWay } from "@/lib/shop-sales";

export const tile = "cursor-pointer flex flex-col items-center gap-1 rounded-2xl border border-stone-200 bg-white p-3 text-center font-semibold leading-tight has-[:checked]:border-brand has-[:checked]:bg-mint";

/** Khách tự lấy, cửa hàng chở, hay tìm người chở. Tiền chở hai bên tự thỏa. `onFee`: tiền chở cộng vào tiền khách phải trả. */
export function ShipFields({ s, today, onFee }: { s?: Sale; today: string; onFee?: (fee: string, unit: MoneyUnit, addsToTotal: boolean) => void }) {
  const [way, setWay] = useState<ShipWay>(s?.ship ?? "lay");
  const [payer, setPayer] = useState<"khach" | "shop">(s?.ship_payer ?? "khach");
  const [unit, setUnit] = useState<MoneyUnit>((s?.ship_fee ?? 0) >= 1e7 ? "trieu" : "ngan");
  const [fee, setFee] = useState(s?.ship_fee ? String(s.ship_fee / (s.ship_fee >= 1e7 ? 1e6 : 1e3)).replace(".", ",") : "");
  const change = (o: { way?: ShipWay; payer?: "khach" | "shop"; fee?: string; unit?: MoneyUnit }) => {
    const n = { way, payer, fee, unit, ...o };
    if (o.way) setWay(o.way);
    if (o.payer) setPayer(o.payer);
    if (o.fee !== undefined) setFee(o.fee);
    if (o.unit) setUnit(o.unit);
    onFee?.(n.fee, n.unit, n.way === "tu_cho" && n.payer === "khach");
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Giao hàng cách nào">
        {SHIP_WAYS.map((w) => (
          <label key={w.value} className={tile}>
            <input type="radio" name="ship" value={w.value} className="sr-only" checked={way === w.value} onChange={() => change({ way: w.value })} />
            <span className="text-3xl text-brand"><Ico e={w.icon} /></span>
            {w.label}
          </label>
        ))}
      </div>
      {way !== "lay" && (
        <>
          <label className="block">
            <span className="label">Giao tới đâu</span>
            <input name="ship_to" className="input" required maxLength={120} defaultValue={s?.ship_to ?? ""} placeholder="Ấp Phú Hòa, xã Tân Phú, gần cầu" />
          </label>
          <div>
            <span className="label">Ngày giao</span>
            <DateQuick label="Ngày giao" name="ship_on" today={today} min={s?.ship_on && s.ship_on < today ? s.ship_on : today} defaultValue={s?.ship_on ?? today} />
          </div>
          {way === "thue" && (
            <fieldset className="flex flex-col gap-2">
              <legend className="label">Người chở quen (nếu có)</legend>
              <input name="carrier_name" className="input" maxLength={60} defaultValue={s?.carrier_name ?? ""} placeholder="Tên người chở" aria-label="Tên người chở" />
              <input name="carrier_phone" className="input" inputMode="tel" maxLength={20} defaultValue={s?.carrier_phone ? localPhone(s.carrier_phone) : ""} placeholder="Số điện thoại người chở" aria-label="Số điện thoại người chở" />
              <p className="text-stone-600">Chưa có ai thì bỏ trống. Ghi xong đơn, bạn đăng tìm xe trên app cho người có xe quanh đây gọi.</p>
            </fieldset>
          )}
          <div>
            <MoneyField label="Tiền chở (hai bên tự thỏa)" name="ship_fee" value={fee} onChange={(v) => change({ fee: v })} unit={unit} onUnit={(u) => change({ unit: u })} placeholder="200" />
          </div>
          <fieldset>
            <legend className="label">Ai chịu tiền chở?</legend>
            <div className="grid grid-cols-2 gap-2">
              {([["khach", "Khách trả"], ["shop", "Cửa hàng chịu"]] as const).map(([v, t]) => (
                <label key={v} className={tile}>
                  <input type="radio" name="ship_payer" value={v} className="sr-only" checked={payer === v} onChange={() => change({ payer: v })} />
                  {t}
                </label>
              ))}
            </div>
            <p className="mt-2 text-stone-600">
              {way === "tu_cho"
                ? payer === "khach" ? "Tiền chở cộng vào tiền khách phải trả." : "Khách chỉ trả tiền hàng."
                : payer === "khach" ? "Khách trả thẳng cho người chở, không tính vào sổ của bạn." : "Giao xong, app ghi tiền này vào phần chi của bạn."}
            </p>
          </fieldset>
        </>
      )}
    </div>
  );
}
