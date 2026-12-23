"use client";

import { Ico } from "@/components/ico";
import { startTransition, useActionState } from "react";
import { LocationPicker } from "@/components/location-picker";
import { MACHINES, SKILLS, type Role } from "@/lib/constants";
import { SPECIALTY_PRESETS } from "@/lib/specialties";
import { MARKET_CROPS, PAY_TERMS, VEHICLES } from "@/lib/market";
import { saveProfile, type ProfileFormState } from "./actions";

type Profile = {
  role: Role;
  full_name: string | null;
  district: string | null;
  commune: string | null;
  lat: number | null;
  lng: number | null;
  skills: string[];
  has_tools: boolean | null;
  experience_years?: number | null;
  specialties?: string[];
  machine_types: string[];
  machine_count: number | null;
  service_radius_km: number | null;
  price_note: string | null;
  bio: string | null;
  buy_crops?: string[];
  vehicles?: string[];
  pay_terms?: string[];
  buy_radius_km?: number | null;
  license_no?: string | null;
};

function Chip({
  name,
  value,
  icon,
  label,
  checked,
}: {
  name: string;
  value: string;
  icon: string;
  label: string;
  checked: boolean;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-stone-200 bg-white p-3 text-center has-[:checked]:border-green-700 has-[:checked]:bg-green-50">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="sr-only" />
      <span className="text-4xl"><Ico e={icon} /></span>
      <span className="font-semibold leading-tight">{label}</span>
    </label>
  );
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(saveProfile, null);
  const { role } = profile;
  const mine = profile.specialties ?? [];
  const extra = mine.filter((s) => !SPECIALTY_PRESETS.some((p) => p.label === s));

  return (
    <form
      action={action}
      onSubmit={(e) => {
        // Gửi qua startTransition để React không xoá dữ liệu đã nhập khi server báo lỗi.
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => action(formData));
      }}
      className="flex flex-col gap-5"
    >
      <div>
        <label className="label" htmlFor="full_name">
          {role === "service" ? "Tên đội / người liên hệ" : role === "buyer" ? "Tên vựa / cơ sở hoặc người liên hệ" : "Họ tên"}
        </label>
        <input id="full_name" name="full_name" className="input" defaultValue={profile.full_name ?? ""} required />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="commune">Xã</label>
          <input id="commune" name="commune" className="input" defaultValue={profile.commune ?? ""} required />
        </div>
        <div>
          <label className="label" htmlFor="district">Huyện</label>
          <input id="district" name="district" className="input" defaultValue={profile.district ?? ""} />
        </div>
      </div>

      <LocationPicker
        defaultLat={profile.lat}
        defaultLng={profile.lng}
        hint={
          role === "farmer"
            ? "Để tìm người làm và đội máy gần ruộng của bạn."
            : role === "buyer"
              ? "Vị trí vựa / kho, để xếp hàng gần bạn lên trước."
              : "Để xếp các việc gần bạn lên trước."
        }
      />

      {role === "worker" && (
        <>
          <fieldset>
            <legend className="label">Bạn làm được việc gì?</legend>
            <div className="grid grid-cols-2 gap-3">
              {SKILLS.map((s) => (
                <Chip key={s.value} name="skills" {...s} checked={profile.skills.includes(s.value)} />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Bạn có dụng cụ riêng không?</legend>
            <div className="grid grid-cols-2 gap-3">
              {[
                { v: "yes", t: "Có" },
                { v: "no", t: "Không" },
              ].map((o) => (
                <label
                  key={o.v}
                  className="cursor-pointer rounded-2xl border border-stone-200 bg-white p-4 text-center text-lg font-semibold has-[:checked]:border-green-700 has-[:checked]:bg-green-50"
                >
                  <input
                    type="radio"
                    name="has_tools"
                    value={o.v}
                    className="sr-only"
                    defaultChecked={profile.has_tools === (o.v === "yes")}
                  />
                  {o.t}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="experience_years">Bạn làm nghề nông bao nhiêu năm rồi?</label>
            <div className="flex items-center gap-2">
              <input
                id="experience_years"
                name="experience_years"
                type="number"
                min={0}
                max={70}
                inputMode="numeric"
                className="input w-28 text-center text-2xl font-bold"
                defaultValue={profile.experience_years ?? ""}
                placeholder="5"
              />
              <span className="text-lg">năm</span>
            </div>
            <p className="mt-1 text-stone-600">Mới vào nghề thì nhập 0.</p>
          </div>
          <fieldset>
            <legend className="label">Sở trường của bạn (chọn mấy cái cũng được)</legend>
            <div className="flex flex-wrap gap-2">
              {SPECIALTY_PRESETS.map((s) => (
                <label
                  key={s.label}
                  className="cursor-pointer rounded-full border border-stone-200 bg-white px-4 py-2 font-semibold has-[:checked]:border-amber-600 has-[:checked]:bg-amber-50"
                >
                  <input type="checkbox" name="specialties" value={s.label} defaultChecked={mine.includes(s.label)} className="sr-only" />
                  <Ico e={s.icon} /> {s.label}
                </label>
              ))}
            </div>
            <label className="mt-3 block">
              <span className="text-stone-600">Sở trường khác (cách nhau dấu phẩy)</span>
              <input name="specialties_extra" className="input mt-1" defaultValue={extra.join(", ")} placeholder="Ví dụ: Ghép cây giỏi, Bắt ốc bươu vàng" />
            </label>
          </fieldset>
        </>
      )}

      {role === "service" && (
        <>
          <fieldset>
            <legend className="label">Đội bạn có máy gì?</legend>
            <div className="grid grid-cols-2 gap-3">
              {MACHINES.map((m) => (
                <Chip key={m.value} name="machine_types" {...m} checked={profile.machine_types.includes(m.value)} />
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="machine_count">Số máy</label>
              <input id="machine_count" name="machine_count" type="number" min={1} inputMode="numeric" className="input" defaultValue={profile.machine_count ?? ""} />
            </div>
            <div>
              <label className="label" htmlFor="service_radius_km">Phục vụ (km)</label>
              <input id="service_radius_km" name="service_radius_km" type="number" min={1} inputMode="numeric" className="input" defaultValue={profile.service_radius_km ?? ""} />
            </div>
          </div>
        </>
      )}

      {role === "buyer" && (
        <>
          <fieldset>
            <legend className="label">Bạn thu mua loại gì? (để trống là mua nhiều loại)</legend>
            <div className="grid grid-cols-3 gap-2">
              {MARKET_CROPS.filter((c) => c.value !== "khac").map((c) => (
                <Chip key={c.value} name="buy_crops" {...c} checked={(profile.buy_crops ?? []).includes(c.value)} />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Xe chở hàng</legend>
            <div className="grid grid-cols-2 gap-3">
              {VEHICLES.map((v) => (
                <Chip key={v.value} name="vehicles" {...v} checked={(profile.vehicles ?? []).includes(v.value)} />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Cách trả tiền cho bà con</legend>
            <div className="grid grid-cols-2 gap-3">
              {PAY_TERMS.map((t) => (
                <Chip key={t.value} name="pay_terms" {...t} checked={(profile.pay_terms ?? []).includes(t.value)} />
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="buy_radius_km">Thu mua trong (km)</label>
              <input id="buy_radius_km" name="buy_radius_km" type="number" min={1} max={300} inputMode="numeric" className="input" defaultValue={profile.buy_radius_km ?? 30} />
            </div>
            <div>
              <label className="label" htmlFor="license_no">Giấy phép / MST</label>
              <input id="license_no" name="license_no" className="input" maxLength={40} defaultValue={profile.license_no ?? ""} placeholder="Không bắt buộc" />
            </div>
          </div>
          <p className="-mt-3 text-stone-600">Có giấy phép kinh doanh hoặc mã số thuế thì bà con tin tưởng hơn.</p>
        </>
      )}

      {role !== "farmer" && role !== "buyer" && (
        <div>
          <label className="label" htmlFor="price_note">Giá tham khảo</label>
          <input
            id="price_note"
            name="price_note"
            className="input"
            placeholder={role === "service" ? "Ví dụ: 2 triệu/ha" : "Ví dụ: 300k/ngày"}
            defaultValue={profile.price_note ?? ""}
          />
        </div>
      )}

      <div>
        <label className="label" htmlFor="bio">Giới thiệu thêm (không bắt buộc)</label>
        <textarea id="bio" name="bio" rows={3} className="input" defaultValue={profile.bio ?? ""} />
      </div>

      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang lưu..." : "Lưu hồ sơ"}
      </button>
    </form>
  );
}
