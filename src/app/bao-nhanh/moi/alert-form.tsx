"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { ALERT_KINDS, ALERT_NEAR_KM } from "@/lib/alerts";
import { CROPS } from "@/lib/crops";
import { pestsOf } from "@/lib/pests";
import { PRICE_CATALOG } from "@/lib/prices";
import { VoiceTextarea } from "../../dang-viec/voice-input";
import { postAlert, type AlertState } from "../actions";

const HINT: Record<string, string> = {
  man: "VD: Nước kênh lên mặn, đừng lấy nước vô ruộng chiều nay",
  nuoc: "VD: Nước kênh Ba Lăng lên ngang bờ (không bắt buộc)",
  sau: "VD: Rầy nâu lên dày ở ruộng lúa 45 ngày",
  thoi_tiet: "VD: Mưa đá ở ấp Tân Phú, gió tốc mái nhà",
  trom: "VD: Mất 2 con bò đêm qua gần cầu Ba Lăng",
  gia: "VD: Thương lái trả dưa hấu thấp hơn tuần trước nhiều",
  vat_nuoi: "VD: Heo nhà ai cũng bỏ ăn, sốt cao",
};

/** Báo nhanh: chọn 1 ô, chụp 1 ảnh, nói 1 câu. Vị trí lấy từ hồ sơ. */
export function AlertForm({ preset, defaultCrop }: { preset: string | null; defaultCrop: string | null }) {
  const [kind, setKind] = useState<string | null>(preset);
  const [crop, setCrop] = useState(defaultCrop ?? "");
  const [trend, setTrend] = useState("");
  const photo = usePhotos(1);
  const [state, action, pending] = useFormAction<AlertState>(postAlert, null);
  const k = ALERT_KINDS.find((x) => x.value === kind);
  const pests = kind === "sau" && crop ? pestsOf(crop) : [];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        if (photo.photos[0]) fd.append("photo", photo.photos[0].blob, "anh.jpg");
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="kind" value={kind ?? ""} />
      <fieldset>
        <legend className="label">Chuyện gì đang xảy ra chỗ bạn?</legend>
        <div className="grid grid-cols-2 gap-2" data-testid="alert-kinds">
          {ALERT_KINDS.map((x) => (
            <button
              key={x.value}
              type="button"
              aria-pressed={kind === x.value}
              onClick={() => setKind(x.value)}
              className="flex min-h-20 flex-col items-start justify-center gap-1 rounded-2xl border border-stone-200 bg-white p-3 text-left aria-pressed:border-red-700 aria-pressed:bg-red-50"
            >
              <span className="text-3xl" aria-hidden><Ico e={x.icon} /></span>
              <span className="font-bold leading-tight">{x.label}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {kind && (
        <>
          {kind === "man" && (
            <div className="rounded-2xl bg-sky-50 p-3">
              <label className="font-bold" htmlFor="measure">Có máy đo? Ghi độ mặn (không bắt buộc)</label>
              <div className="mt-1 flex items-center gap-2">
                <input id="measure" name="measure" inputMode="decimal" className="input w-32 text-center text-2xl font-bold" placeholder="2,5" />
                <span className="text-xl font-bold">phần ngàn</span>
              </div>
              <p className="mt-1 text-sm text-sky-900">Nhiều nhà đo thì app vẽ bảng độ mặn theo ấp.</p>
            </div>
          )}
          {kind === "nuoc" && (
            <fieldset>
              <legend className="label">Nước đang lên hay xuống?</legend>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { v: "len", t: "Nước lên", i: "⬆️" },
                  { v: "xuong", t: "Nước xuống", i: "⬇️" },
                ].map((x) => (
                  <button key={x.v} type="button" aria-pressed={trend === x.v} onClick={() => setTrend(x.v)} className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border text-lg font-bold ${trend === x.v ? "border-brand bg-brand text-white" : "border-stone-300 bg-white"}`}>
                    <span className="text-3xl" aria-hidden><Ico e={x.i} /></span> {x.t}
                  </button>
                ))}
              </div>
              <input type="hidden" name="trend" value={trend} />
            </fieldset>
          )}
          {kind === "sau" && (
            <div className="flex flex-col gap-2 rounded-2xl bg-red-50 p-3">
              <label className="font-bold" htmlFor="crop">Trên cây gì?</label>
              <select id="crop" name="crop" className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
                <option value="">Chọn cây</option>
                {CROPS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              {pests.length > 0 && (
                <>
                  <label className="font-bold" htmlFor="pest_key">Sâu bệnh gì? (nếu biết)</label>
                  <select id="pest_key" name="pest_key" className="input" defaultValue="">
                    <option value="">Chưa biết</option>
                    {pests.map((p) => (
                      <option key={p.key} value={p.key}>{p.name}</option>
                    ))}
                  </select>
                  <p className="text-sm text-red-900">Chọn đúng sâu bệnh thì ruộng cùng cây của bà con gần đây sẽ hiện “<Ico e="🚨" /> Gần bạn”.</p>
                </>
              )}
            </div>
          )}
          {kind === "gia" && (
            <div className="flex flex-col gap-2 rounded-2xl bg-orange-50 p-3">
              <label className="font-bold" htmlFor="crop">Nông sản gì?</label>
              <select id="crop" name="crop" className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
                <option value="">Chọn nông sản</option>
                {PRICE_CATALOG.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              <label className="font-bold" htmlFor="price">Thương lái trả bao nhiêu?</label>
              <div className="flex items-center gap-2">
                <input id="price" name="price" inputMode="decimal" className="input text-2xl font-bold" placeholder="4" />
                <span className="shrink-0 text-lg font-semibold">ngàn một ký</span>
              </div>
              <p className="text-sm text-orange-900">Giá này cũng vào bảng Giá tham khảo cho bà con.</p>
            </div>
          )}
          {kind === "trom" && (
            <p className="rounded-2xl bg-amber-50 p-3 text-amber-950" data-testid="theft-note">
              <b>Không ghi tên, không chụp mặt người bị nghi.</b> Chỉ báo chỗ nào, lúc nào, mất gì thôi nhé, để khỏi oan cho ai.
            </p>
          )}
          <div>
            <span className="label">Nói hoặc gõ một câu (bấm <Ico e="🎤" /> để nói)</span>
            <VoiceTextarea name="body" placeholder={HINT[kind]} />
          </div>
          <PhotoPicker state={photo} label="Chụp 1 ảnh" small />
          <p className="text-stone-600"><Ico e="📍" /> Vị trí lấy từ hồ sơ, người khác chỉ thấy tên xã. Bà con trong {ALERT_NEAR_KM} cây số sẽ thấy tin này trước.</p>
        </>
      )}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="min-h-14 rounded-2xl bg-red-700 text-lg font-bold text-white disabled:opacity-50" disabled={pending || !kind || (kind === "nuoc" && !trend)}>
        {pending ? "Đang gửi..." : k ? <><Ico e="📣" /> Báo: {k.label.toLowerCase()}</> : "Chọn chuyện gì ở trên"}
      </button>
    </form>
  );
}
