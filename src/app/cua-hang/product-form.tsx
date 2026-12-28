"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { CropThumb } from "@/components/crop-thumb";
import { MoneyField } from "@/components/number-field";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { SupplyThumb } from "@/components/supply-thumb";
import { CROPS } from "@/lib/crops";
import type { MoneyUnit } from "@/lib/money";
import { ALL_CROPS, cropName, LIMITS, SUPPLY_KINDS, type Supply } from "@/lib/supplies";
import { groupsOf, splitPack, unitsFor } from "@/lib/supply-groups";
import { useFormAction } from "@/lib/use-form-action";
import { saveProduct, type ShopState } from "./actions";

const tile = "cursor-pointer flex flex-col items-center gap-1 rounded-2xl border border-stone-200 bg-white p-3 text-center font-semibold leading-tight has-[:checked]:border-brand has-[:checked]:bg-mint";

export function ProductForm({ p, licensed }: { p: Supply | null; licensed: boolean }) {
  const [state, action, pending] = useFormAction<ShopState>(saveProduct, null);
  const photos = usePhotos(1);
  const [kind, setKind] = useState<string>(p?.kind ?? "");
  const groups = groupsOf(kind);
  const was = splitPack(p?.pack);
  const [picked, setPicked] = useState<string | null>(p ? was.unit : null);
  const sell = picked ?? (kind ? unitsFor(kind)[0] : "");
  const units = kind ? [...new Set([...unitsFor(kind), ...(sell ? [sell] : [])])] : [];
  const word = sell.toLowerCase();
  const inKg = kind === "phan" || kind === "giong" || sell === "Bao";
  const [price, setPrice] = useState(p?.price != null ? String(p.price / (p.price >= 1e7 ? 1e6 : 1e3)).replace(".", ",") : "");
  const [unit, setUnit] = useState<MoneyUnit>((p?.price ?? 0) >= 1e7 ? "trieu" : "ngan");
  const [all, setAll] = useState(p?.crops.includes(ALL_CROPS) ?? false);
  const [drop, setDrop] = useState(false);
  const other = (p?.crops ?? []).filter((c) => c !== ALL_CROPS && !CROPS.some((x) => x.value === c)).map(cropName).join(", ");

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        if (photos.photos[0]) fd.set("photo", photos.photos[0].blob, "hinh.jpg");
        startTransition(() => action(fd));
      }}
    >
      {p && <input type="hidden" name="id" value={p.id} />}
      <fieldset>
        <legend className="label">Loại hàng</legend>
        <div className="grid grid-cols-3 gap-2">
          {SUPPLY_KINDS.map((k) => (
            <label key={k.value} className={tile}>
              <input type="radio" name="kind" value={k.value} className="sr-only" required checked={kind === k.value} onChange={() => setKind(k.value)} />
              <span className="text-3xl text-brand"><Ico e={k.icon} /></span>
              {k.label}
            </label>
          ))}
        </div>
        {kind === "thuoc" && !licensed && <p className="mt-2 rounded-2xl bg-amber-50 p-3 text-amber-950">Bạn cứ ghi trước. Bà con chỉ thấy món thuốc sau khi quản trị viên duyệt giấy bán thuốc của bạn.</p>}
      </fieldset>

      {groups.length > 0 && (
        <div>
          <label className="label" htmlFor="grp">Nhóm</label>
          <select id="grp" key={kind} name="grp" className="input" defaultValue={p?.kind === kind ? (p.grp ?? "") : ""}>
            <option value="">App tự xếp theo tên hàng</option>
            {groups.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </div>
      )}

      <div>
        <label className="label" htmlFor="name">Tên hàng</label>
        <input id="name" name="name" className="input" required minLength={2} maxLength={LIMITS.name} defaultValue={p?.name ?? ""} placeholder="Ví dụ: Phân NPK 16-16-8" />
      </div>
      {kind && (
        <fieldset>
          <legend className="label">Bán theo gì?</legend>
          <div className="flex flex-wrap gap-2">
            {units.map((u) => (
              <label key={u} className="chip cursor-pointer px-4! has-[:checked]:bg-brand has-[:checked]:text-white">
                <input type="radio" name="unit" value={u} className="sr-only" checked={sell === u} onChange={() => setPicked(u)} />
                {u}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="size">{word ? (inKg ? `Mỗi ${word} mấy ký` : `Cỡ một ${word}`) : "Cỡ"}</label>
          <input id="size" name="size" className="input" maxLength={LIMITS.pack - 8} defaultValue={was.size} placeholder={inKg ? "50 ký" : kind === "thuoc" ? "100 ml" : "Không bắt buộc"} />
        </div>
        <div>
          <label className="label" htmlFor="code">Mã hàng</label>
          <input id="code" name="code" className="input" maxLength={LIMITS.code} defaultValue={p?.code ?? ""} placeholder="Không bắt buộc" />
        </div>
      </div>
      <div>
        <MoneyField label="Giá bán" name="price" value={price} onChange={setPrice} unit={unit} onUnit={setUnit} placeholder="610" />
        <p className="px-1 text-stone-600">Để trống thì bà con thấy “Gọi hỏi giá”.</p>
      </div>

      <fieldset>
        <legend className="label">Hình món hàng</legend>
        <div className="flex items-start gap-3">
          {p?.photo && !drop && !photos.photos.length && (
            <div className="flex flex-col items-center gap-1">
              <SupplyThumb p={p} size="h-28 w-28" />
              <button type="button" className="min-h-11 text-stone-700 underline" onClick={() => setDrop(true)}>Bỏ hình</button>
            </div>
          )}
          <div className="flex-1"><PhotoPicker state={photos} label={p?.photo && !drop ? "Đổi hình" : "Chụp, chọn hình"} /></div>
        </div>
        {drop && <input type="hidden" name="drop_photo" value="1" />}
        <p className="mt-1 text-stone-600">Chụp thẳng mặt trước, thấy rõ tên trên bao bì.</p>
      </fieldset>

      <div>
        <label className="label" htmlFor="uses">Công dụng</label>
        <textarea id="uses" name="uses" rows={3} className="input" maxLength={LIMITS.uses} defaultValue={p?.uses ?? ""} placeholder={kind === "thuoc" ? "Ghi đúng như trên nhãn: trừ sâu gì, bệnh gì" : "Ví dụ: bón thúc, giúp cây ra lá, ra rễ"} />
      </div>

      <fieldset>
        <legend className="label">Dùng cho cây nào?</legend>
        <div className="grid grid-cols-3 gap-2">
          <label className={tile}>
            <input type="checkbox" name="crops" value={ALL_CROPS} className="sr-only" checked={all} onChange={(e) => setAll(e.target.checked)} />
            <span className="flex h-12 items-center text-3xl text-brand"><Ico e="🌱" /></span>
            Cây nào cũng được
          </label>
          {!all && CROPS.map((c) => (
            <label key={c.value} className={tile}>
              <input type="checkbox" name="crops" value={c.value} className="sr-only" defaultChecked={p?.crops.includes(c.value)} />
              <CropThumb k={c.value} icon={c.icon} size="h-12 w-12" />
              {c.label}
            </label>
          ))}
        </div>
        {!all && (
          <label className="mt-3 block">
            <span className="text-stone-700">Cây khác, cách nhau dấu phẩy</span>
            <input name="crops_other" className="input mt-1" defaultValue={other} placeholder="Sầu riêng, Thanh long" />
          </label>
        )}
      </fieldset>

      <fieldset>
        <legend className="label">Còn hàng không?</legend>
        <div className="grid grid-cols-2 gap-2">
          {[["1", "Còn hàng"], ["0", "Hết hàng"]].map(([v, t]) => (
            <label key={v} className={tile}>
              <input type="radio" name="in_stock" value={v} className="sr-only" defaultChecked={(p?.in_stock ?? true) === (v === "1")} />
              {t}
            </label>
          ))}
        </div>
      </fieldset>

      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : p ? "Lưu" : "Đăng món này"}</button>
    </form>
  );
}
