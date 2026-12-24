"use client";

import { Check } from "lucide-react";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { formatVND, parseMillions } from "@/lib/money";
import { Pick } from "../../../chot/deal-form";
import { addPayment, type DealState } from "../../actions";

/** Ghi một lần trả tiền: bao nhiêu, cách nào, ngày nào, kèm ảnh nếu có. */
export function PayForm({ offerId, owed, buying, otherName, solo, today }: { offerId: string; owed: number; buying: boolean; otherName: string; solo: boolean; today: string }) {
  const [raw, setRaw] = useState("");
  const [method, setMethod] = useState<"chuyen_khoan" | "tien_mat" | null>(null);
  const photos = usePhotos(3);
  const [state, action, pending] = useFormAction<DealState>(addPayment, null);
  const v = parseMillions(raw);
  const amount = typeof v === "number" ? v : 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        photos.photos.forEach((p, i) => fd.append("photos", new File([p.blob], `anh-${i + 1}.jpg`, { type: p.blob.type || "image/jpeg" })));
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label={buying ? "Ghi tiền đã trả" : "Ghi đã nhận tiền"}
    >
      <input type="hidden" name="offer_id" value={offerId} />
      <div className="flex flex-col gap-2">
        <label className="label text-lg! mb-0!" htmlFor="amount">{buying ? "Trả bao nhiêu?" : "Nhận bao nhiêu?"}</label>
        <span className="flex items-center gap-3"><input id="amount" name="amount" inputMode="decimal" className="input w-48! text-2xl font-bold" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="5" required /> <span className="font-semibold">{/^\D*\d[\d.]{4,}$/.test(raw.trim()) ? "đồng" : "triệu đồng"}</span></span>
        {owed > 0 && <button type="button" onClick={() => setRaw(owed.toLocaleString("vi-VN"))} className="btn-soft self-start">Hết {formatVND(owed)}</button>}
        {amount > 0 && <p className="text-brand-dark">Là <b>{formatVND(amount)}</b>{owed > 0 && amount < owed ? `, còn thiếu ${formatVND(owed - amount)}` : ""}</p>}
        {owed > 0 && amount > owed && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Nhiều hơn số còn thiếu {formatVND(owed)}. Bạn coi lại nhé.</p>}
      </div>
      <div>
        <span className="label text-lg!">Trả cách nào?</span>
        <Pick label="Trả cách nào" name="method" value={method} onPick={setMethod} options={[{ v: "chuyen_khoan", t: "Chuyển khoản" }, { v: "tien_mat", t: "Tiền mặt" }]} />
      </div>
      <div>
        <span className="label text-lg!">Trả ngày nào?</span>
        <DateQuick label="Ngày trả tiền" name="paid_on" today={today} past defaultValue={today} required />
      </div>
      <div className="flex flex-col gap-2">
        <span className="label text-lg! mb-0!">{method === "tien_mat" ? "Ảnh tiền mặt, giấy ký nhận" : method === "chuyen_khoan" ? "Ảnh chụp màn hình" : "Ảnh"} (không bắt buộc)</span>
        <PhotoPicker state={photos} label={photos.photos.length ? "Thêm ảnh" : "Chụp, chọn ảnh"} />
        <p className="text-stone-600">{method === "tien_mat" ? "Chụp lúc đếm tiền, hoặc chụp tờ giấy hai bên ký." : "Có ảnh thì sau này dễ dò. Không có ảnh vẫn ghi được."} Ảnh chỉ hai bên trong đơn xem được.</p>
      </div>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending || !method}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : solo ? "Ghi vào sổ" : `Báo ${otherName}`}</button>
    </form>
  );
}
