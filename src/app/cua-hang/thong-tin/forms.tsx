"use client";

import { startTransition } from "react";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { useFormAction } from "@/lib/use-form-action";
import { saveShop, sendLicense, type ShopState } from "../actions";

const box = "flex cursor-pointer items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-lg font-semibold has-[:checked]:border-brand has-[:checked]:bg-mint";

export function ShopForm({ shop }: { shop: { address: string | null; hours: string | null; delivers: boolean; credit: boolean } | null }) {
  const [state, action, pending] = useFormAction<ShopState>(saveShop, null);
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
      <div>
        <label className="label" htmlFor="address">Địa chỉ cửa hàng</label>
        <input id="address" name="address" className="input" maxLength={160} defaultValue={shop?.address ?? ""} placeholder="Chợ Tân Hòa, gần cầu" />
      </div>
      <div>
        <label className="label" htmlFor="hours">Giờ mở cửa</label>
        <input id="hours" name="hours" className="input" maxLength={60} defaultValue={shop?.hours ?? ""} placeholder="6 giờ sáng tới 6 giờ chiều" />
      </div>
      <label className={box}><input type="checkbox" name="delivers" value="1" defaultChecked={shop?.delivers} className="h-6 w-6 accent-[#007e2f]" /> Có giao tận ruộng</label>
      <label className={box}><input type="checkbox" name="credit" value="1" defaultChecked={shop?.credit} className="h-6 w-6 accent-[#007e2f]" /> Cho mua thiếu, trả sau</label>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Lưu"}</button>
    </form>
  );
}

export function LicenseForm({ today, no }: { today: string; no: string | null }) {
  const [state, action, pending] = useFormAction<ShopState>(sendLicense, null);
  const photos = usePhotos(1);
  if (state?.ok) return <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark" role="status">{state.ok}</p>;
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        if (photos.photos[0]) fd.set("photo", photos.photos[0].blob, "giay.jpg");
        startTransition(() => action(fd));
      }}
    >
      <PhotoPicker state={photos} label="Chụp giấy" />
      <div>
        <label className="label" htmlFor="license_no">Số giấy</label>
        <input id="license_no" name="license_no" className="input" maxLength={60} required defaultValue={no ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="license_until">Giấy có hạn tới ngày</label>
        <input id="license_until" name="license_until" type="date" min={today} className="input" required />
      </div>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang gửi..." : "Gửi giấy"}</button>
    </form>
  );
}
