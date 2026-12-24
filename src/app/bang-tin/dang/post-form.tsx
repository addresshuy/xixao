"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { CROPS, OTHER_CROP } from "@/lib/crops";
import { MAX_POST_PHOTOS, POST_KINDS } from "@/lib/feed";
import { pestsOf } from "@/lib/pests";
import { createPost, type FormState } from "../actions";

export function PostForm({ kind: kind0, crop: crop0, pest: pest0 }: { kind: string; crop: string; pest: string }) {
  const [state, action, pending] = useFormAction<FormState>(createPost, null);
  const [kind, setKind] = useState(kind0);
  const [crop, setCrop] = useState(crop0);
  const [pest, setPest] = useState(pest0);
  const [body, setBody] = useState("");
  const photos = usePhotos(MAX_POST_PHOTOS);
  const pests = crop && crop !== OTHER_CROP ? pestsOf(crop) : [];

  const placeholder =
    kind === "hoi"
      ? "Ví dụ: Lúa 40 ngày bị vàng lá từ chóp, có đốm nâu. Có ai bị giống vậy không, xử lý sao?"
      : kind === "khoe_mua"
        ? "Ví dụ: Vụ này ruộng nhà được 1 tấn 1/công, lúa ST25, bán 9 giá."
        : kind === "rao_vat"
          ? "Ví dụ: Cho thuê máy cắt cỏ, 150 ngàn/ngày, ở ấp 3."
          : "Ví dụ: Mình rải vôi trước khi sạ, đất bớt phèn, lúa lên đều hơn.";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        photos.photos.forEach((x, i) => fd.append("photos", x.blob, `anh-${i + 1}.jpg`));
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      <fieldset>
        <legend className="label">Bạn muốn đăng gì?</legend>
        <div className="grid grid-cols-2 gap-2">
          {POST_KINDS.map((k) => (
            <label
              key={k.value}
              className="flex cursor-pointer flex-col gap-0.5 rounded-2xl border border-stone-200 bg-white p-3 has-[:checked]:border-brand has-[:checked]:bg-mint"
            >
              <input type="radio" name="kind" value={k.value} className="sr-only" required checked={kind === k.value} onChange={() => setKind(k.value)} />
              <span className="text-lg font-bold"><span aria-hidden><Ico e={k.icon} /></span> {k.label}</span>
              <span className="text-sm leading-tight text-stone-600">{k.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="label">Loại cây {kind === "hoi" ? "" : "(không bắt buộc)"}</legend>
        <div className="relative -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {[{ value: "", icon: "➖", label: "Không" }, ...CROPS.map((c) => ({ value: c.value, icon: c.icon, label: c.label })), { value: OTHER_CROP, icon: "🌱", label: "Cây khác" }].map((c) => (
            <label key={c.value || "none"} className="chip cursor-pointer has-[:checked]:bg-brand! has-[:checked]:text-white!">
              <input
                type="radio"
                name="crop"
                value={c.value}
                className="sr-only"
                checked={crop === c.value}
                onChange={() => {
                  setCrop(c.value);
                  setPest("");
                }}
              />
              <span className="chip-icon" aria-hidden><Ico e={c.icon} /></span>
              <span className="whitespace-nowrap">{c.label}</span>
            </label>
          ))}
        </div>
        {crop === OTHER_CROP && <input name="crop_other" className="input mt-2" placeholder="Tên cây, ví dụ: Sầu riêng" maxLength={60} required aria-label="Tên cây" />}
      </fieldset>

      {kind === "hoi" && pests.length > 0 && (
        <div>
          <label className="label" htmlFor="pest_key">Nghi bị sâu bệnh gì? (không bắt buộc)</label>
          <select id="pest_key" name="pest_key" className="input" value={pest} onChange={(e) => setPest(e.target.value)}>
            <option value="">Chưa biết</option>
            {pests.map((p) => (
              <option key={p.key} value={p.key}>{p.icon} {p.name}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="label" htmlFor="body">{kind === "hoi" ? "Câu hỏi của bạn" : "Nội dung"}</label>
        <textarea id="body" name="body" rows={5} maxLength={2000} required className="input" placeholder={placeholder} value={body} onChange={(e) => setBody(e.target.value)} />
      </div>

      <fieldset>
        <legend className="label">Ảnh (tối đa {MAX_POST_PHOTOS})</legend>
        <PhotoPicker state={photos} />
        <p className="mt-1 text-stone-600">{kind === "hoi" ? "Chụp gần chỗ bị bệnh (lá, thân, trái) cho dễ nhìn." : "Chỉ đăng ảnh, chưa đăng video được."}</p>
      </fieldset>

      {state?.error && <p role="alert" className="font-semibold text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn-primary">{pending ? "Đang đăng..." : "Đăng lên bảng tin"}</button>
      <p className="text-sm text-stone-600">Bài hiện cho bà con gần bạn. Không đăng số tài khoản, không chửi bới.</p>
    </form>
  );
}
