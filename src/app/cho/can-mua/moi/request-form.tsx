"use client";

import { startTransition, useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { Review, type ReviewRow } from "@/components/review";
import { formatDateFull } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
import { cropLabel, FREQUENCIES, QUALITY, type BuyRequest } from "@/lib/market";
import { parsePriceInput } from "@/lib/money";
import { qtyQuestion } from "@/lib/retail";
import { useFormAction } from "@/lib/use-form-action";
import { createRequest, type FormState } from "../../actions";
import { Pick } from "../../chot/deal-form";
import { CropPicker, PriceInput, QtyInput, QualityPicker } from "../../form-parts";

/** Ghi một loại lên bảng giá thu mua, hoặc sửa loại đã ghi (`old`). */
export function RequestForm({ today, defaultCrop, defaultOther = null, daily = false, truck = null, old = null }: { today: string; defaultCrop: string | null; defaultOther?: string | null; daily?: boolean; truck?: "buyer" | "farmer" | null; old?: BuyRequest | null }) {
  const [state, action, pending] = useFormAction<FormState>(createRequest, null);
  const [freq, setFreq] = useState<string>(old?.frequency ?? (daily ? "hang_ngay" : "mot_lan"));
  const [who, setWho] = useState(old?.truck ?? truck);
  const oldTon = !!old && Number(old.quantity_kg) >= 1000;
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const readBack = (fd: FormData): ReviewRow[] => {
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const day = (iso: string) => `${formatDateFull(iso)} (${lunarShort(iso)})`;
    const [lo, hi] = [parsePriceInput(get("price_min")), parsePriceInput(get("price_max"))].map((n) => (typeof n === "number" ? `${n.toLocaleString("vi-VN")}đ` : null));
    return [
      { label: "Cần mua", value: [cropLabel(get("crop"), get("crop_other")), get("variety")].filter(Boolean).join(", "), big: true },
      { label: qtyQuestion(freq).replace("Cần bao nhiêu", "Số lượng").replace("Cần mua bao nhiêu", "Số lượng").replace("?", ""), value: `${get("quantity")} ${get("qty_unit") === "tan" ? "tấn" : "ký"}` },
      { label: "Giá mua", value: `${[lo, hi].filter(Boolean).join(" tới ")} một ký`, big: true },
      { label: "Mua kiểu", value: FREQUENCIES.find((f) => f.value === get("frequency"))?.label },
      { label: "Cần từ", value: get("need_from") && day(get("need_from")) },
      { label: "Tới", value: get("need_to") && day(get("need_to")) },
      { label: "Hàng phải", value: QUALITY.filter((q) => fd.getAll("quality_req").includes(q.value)).map((q) => q.label).join("\n") },
      { label: "Tiêu chuẩn khi cân", value: get("quality_note") },
      { label: "Ai lo xe", value: who === "buyer" ? "Bên mình tới ruộng lấy" : who === "farmer" ? "Chủ ruộng chở tới" : "Tính sau" },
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
    >
      {rows && <Review rows={rows} submit={old ? "Lưu lại" : "Lên bảng giá"} pending={pending} error={state?.error} onEdit={() => setRows(null)} />}
      <div hidden={!!rows} className="flex flex-col gap-6 [&[hidden]]:hidden">
      {old && <input type="hidden" name="id" value={old.id} />}
      <CropPicker defaultCrop={old?.crop ?? defaultCrop} defaultOther={old ? old.crop_label : defaultOther} />
      <div>
        <label className="label" htmlFor="variety">Giống / loại (không bắt buộc)</label>
        <input id="variety" name="variety" className="input" placeholder="Ví dụ: OM18, ST25, Mít Thái" maxLength={60} defaultValue={old?.variety ?? ""} />
      </div>
      <fieldset>
        <legend className="label">Mua một lần hay lấy đều?</legend>
        <div className="flex flex-wrap gap-2">
          {FREQUENCIES.map((f) => (
            <label key={f.value} className="cursor-pointer rounded-full bg-mint px-4 py-2 font-semibold text-brand-dark has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="radio" name="frequency" value={f.value} checked={freq === f.value} onChange={() => setFreq(f.value)} className="sr-only" />
              {f.label}
            </label>
          ))}
        </div>
      </fieldset>
      <QtyInput label={qtyQuestion(freq)} defaultValue={old ? (oldTon ? String(Number(old.quantity_kg) / 1000).replace(".", ",") : Number(old.quantity_kg)) : ""} defaultTon={old ? oldTon : !daily} />
      <div className="flex flex-col gap-3">
        <PriceInput name="price_min" label="Giá mua một ký" defaultValue={old?.price_min} />
        <PriceInput name="price_max" label="Hàng đẹp trả tới (không bắt buộc)" defaultValue={old?.price_max} />
      </div>
      <p className="-mt-3 text-stone-600">Gõ 8 là 8.000đ một ký. Bà con thấy giá này, giá đổi thì bạn sửa ngay trên quầy.</p>

      <div>
        <label className="label" htmlFor="need_from">Cần từ ngày nào?</label>
        <DateQuick label="Cần từ ngày" id="need_from" name="need_from" today={today} defaultValue={old?.need_from ?? today} required />
      </div>
      <div>
        <label className="label" htmlFor="need_to">Mua tới ngày nào?</label>
        <DateQuick label="Mua tới ngày" id="need_to" name="need_to" today={today} defaultValue={old?.need_to ?? undefined} optional="Chưa biết" />
      </div>

      <QualityPicker name="quality_req" legend="Yêu cầu bắt buộc về chất lượng" hint="Lúc kiểm hàng bạn chấm theo những điều này. Chỉ chọn cái thật sự cần." defaults={old?.quality_req} />
      <div>
        <label className="label" htmlFor="quality_note">Tiêu chuẩn khi cân (không bắt buộc)</label>
        <textarea id="quality_note" name="quality_note" rows={2} maxLength={500} className="input" defaultValue={old?.quality_note ?? ""} placeholder="Ví dụ: độ ẩm dưới 17%, trái từ 8 ký, không dập, không sâu" />
      </div>

      <div>
        <span className="label">Ai lo xe chở?</span>
        <Pick label="Ai lo xe chở" name="truck" value={who} onPick={setWho} options={[{ v: "buyer", t: "Bên tôi", s: "tới ruộng lấy" }, { v: "farmer", t: "Chủ ruộng", s: "chở tới cho tôi" }]} />
      </div>
      <button className="btn-primary" disabled={pending}>
        {old ? "Xem lại rồi lưu" : "Xem lại rồi đăng"}
      </button>
      </div>
    </form>
  );
}
