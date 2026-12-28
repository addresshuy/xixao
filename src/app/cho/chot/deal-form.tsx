"use client";

import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { Check } from "lucide-react";
import { DateQuick } from "@/components/date-quick";
import { formatMoneyShort, formatVND, parseMillions, parsePriceInput } from "@/lib/money";
import { parseQtyInput } from "@/lib/market";
import { CropPicker } from "../form-parts";
import { editDeal, recordDeal, recordOffDeal, type DealState } from "../don/actions";

/** Hai hoặc ba nút chọn một. */
export function Pick<T extends string>({ value, onPick, options, label, name }: { value: T | null; onPick: (v: T) => void; options: { v: T; t: string; s?: string }[]; label: string; name?: string }) {
  return (
    <div className={`grid gap-2 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onPick(o.v)}
          className={`flex min-h-15 flex-col items-center justify-center rounded-2xl border px-2 py-2 text-center leading-tight ${value === o.v ? "border-brand bg-brand text-white" : "border-stone-300 bg-white"}`}
        >
          <b className="text-lg leading-tight">{o.t}</b>
          {o.s && <span className="text-sm">{o.s}</span>}
        </button>
      ))}
      {name && <input type="hidden" name={name} value={value ?? ""} />}
    </div>
  );
}

export type DealFormProps = {
  /** moi: chốt qua điện thoại; sua: sửa đơn chưa cân; ngoai: lô mua ngoài app. */
  mode: "moi" | "sua" | "ngoai";
  ids: { listing_id?: string; request_id?: string; other_id?: string; offer_id?: string };
  buying: boolean;
  otherName: string;
  today: string;
  min: string;
  price: number | null;
  qtyKg: number | null;
  date: string;
  truck: "buyer" | "farmer" | null;
};

const comma = (n: number) => String(n).replace(".", ",");

export function DealForm({ mode, ids, buying, otherName, today, min, price, qtyKg, date, truck }: DealFormProps) {
  const [state, action, pending] = useFormAction<DealState>(mode === "moi" ? recordDeal : mode === "sua" ? editDeal : recordOffDeal, null);
  const [p, setP] = useState(price ? comma(price / 1000) : "");
  const ton0 = (qtyKg ?? 1000) >= 1000;
  const [ton, setTon] = useState(ton0);
  const [q, setQ] = useState(qtyKg ? comma(ton0 ? qtyKg / 1000 : qtyKg) : "");
  const [who, setWho] = useState(truck);
  const [coc, setCoc] = useState<"0" | "1">("0");
  const [cocTien, setCocTien] = useState("");
  const [cach, setCach] = useState<"tien_mat" | "chuyen_khoan">("tien_mat");
  const pv = parsePriceInput(p);
  const qv = parseQtyInput(q, ton);
  const total = typeof pv === "number" && typeof qv === "number" ? pv * qv : null;
  const dep = parseMillions(cocTien);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Ghi giá đã chốt"
    >
      {Object.entries(ids).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      {mode === "ngoai" && (
        <>
          <label>
            <span className="label">Mua của ai?</span>
            <input name="off_name" className="input" placeholder="Ví dụ: Chú Bảy Lợi" maxLength={60} required />
          </label>
          <label>
            <span className="label">Số điện thoại (không bắt buộc)</span>
            <input name="off_phone" type="tel" inputMode="tel" className="input" placeholder="Để sau này gọi cho lẹ" />
          </label>
          <CropPicker defaultCrop={null} />
        </>
      )}
      <label>
        <span className="label text-lg!">Giá chốt</span>
        <span className="flex items-center gap-3">
          <input name="price" inputMode="decimal" className="input w-36! text-2xl font-bold" value={p} onChange={(e) => setP(e.target.value)} placeholder="8,6" required />
          <span className="font-semibold">ngàn đồng một ký</span>
        </span>
        {typeof pv === "number" && pv > 0 && <span className="mt-1 block text-brand-dark">Là <b>{formatVND(pv)}</b> một ký</span>}
      </label>
      <div>
        <label className="label text-lg!" htmlFor="quantity">{buying ? "Mua bao nhiêu?" : "Bán bao nhiêu?"}</label>
        <div className="flex items-stretch gap-2">
          <input id="quantity" name="quantity" inputMode="decimal" className="input w-36! text-2xl font-bold" value={q} onChange={(e) => setQ(e.target.value)} required />
          <input type="hidden" name="qty_unit" value={ton ? "tan" : "ky"} />
          <div className="flex-1">
            <Pick label="Đơn vị" value={ton ? "tan" : "ky"} onPick={(v) => setTon(v === "tan")} options={[{ v: "ky", t: "ký" }, { v: "tan", t: "tấn" }]} />
          </div>
        </div>
      </div>
      <div>
        <span className="label text-lg!">Ngày nào tới cân?</span>
        <DateQuick label="Ngày tới cân" name="pickup_date" today={today} min={min} defaultValue={date} required />
      </div>
      <div>
        <span className="label text-lg!">Ai lo xe chở?</span>
        <Pick
          label="Ai lo xe chở"
          name="truck"
          value={who}
          onPick={setWho}
          options={
            buying
              ? [{ v: "buyer", t: "Tôi lo xe", s: "tới ruộng lấy" }, { v: "farmer", t: "Chủ ruộng", s: "chở tới cho tôi" }]
              : [{ v: "buyer", t: "Thương lái", s: "tới ruộng lấy" }, { v: "farmer", t: "Tôi lo xe", s: "chở tới nơi mua" }]
          }
        />
      </div>
      {mode !== "sua" && (
        <div className="flex flex-col gap-2">
          <span className="label text-lg! mb-0!">{buying ? "Đưa cọc chưa?" : "Nhận cọc chưa?"}</span>
          <Pick label="Tiền cọc" name="has_deposit" value={coc} onPick={setCoc} options={[{ v: "0", t: "Chưa cọc" }, { v: "1", t: "Có cọc" }]} />
          {coc === "1" && (
            <>
              <label className="flex items-center gap-3">
                <input name="deposit" inputMode="decimal" aria-label="Tiền cọc, triệu đồng" className="input w-36! text-2xl font-bold" value={cocTien} onChange={(e) => setCocTien(e.target.value)} placeholder="2" required />
                <span className="font-semibold">triệu đồng</span>
              </label>
              {typeof dep === "number" && dep > 0 && <p className="text-brand-dark">Là <b>{formatVND(dep)}</b></p>}
              <Pick label="Đưa cọc cách nào" name="deposit_method" value={cach} onPick={setCach} options={[{ v: "tien_mat", t: "Tiền mặt" }, { v: "chuyen_khoan", t: "Chuyển khoản" }]} />
            </>
          )}
        </div>
      )}
      {total != null && total > 0 && (
        <p className="rounded-2xl bg-mint p-3 text-brand-dark" data-testid="deal-sum">Khoảng <b>{formatMoneyShort(total)} đồng</b>. Cân xong mới tính tiền thật.</p>
      )}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        <Check aria-hidden className="h-6 w-6" />
        {pending ? "Đang lưu..." : mode === "ngoai" ? "Ghi vào Đơn mua" : mode === "sua" ? `Lưu, báo ${otherName}` : `Ghi lại, báo ${otherName}`}
      </button>
    </form>
  );
}
