"use client";

import { startTransition, useActionState, useState } from "react";
import { LocationPicker } from "@/components/location-picker";
import { SKILLS } from "@/lib/constants";
import { createJob, type JobFormState } from "./actions";
import { VoiceTextarea } from "./voice-input";

export function JobForm({
  defaultCommune,
  defaultLat,
  defaultLng,
  defaultType,
  defaultDate,
  defaultWorkers,
  today,
}: {
  defaultCommune: string;
  defaultLat: number | null;
  defaultLng: number | null;
  defaultType: string | null;
  defaultDate: string;
  defaultWorkers: number;
  today: string;
}) {
  const [state, action, pending] = useActionState<JobFormState, FormData>(createJob, null);
  const [workers, setWorkers] = useState(defaultWorkers);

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
      <fieldset>
        <legend className="label">1. Cần làm việc gì?</legend>
        <div className="grid grid-cols-2 gap-3">
          {SKILLS.map((s) => (
            <label
              key={s.value}
              className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-stone-200 bg-white p-3 text-center has-[:checked]:border-green-700 has-[:checked]:bg-green-50"
            >
              <input type="radio" name="job_type" value={s.value} className="sr-only" required defaultChecked={defaultType === s.value} />
              <span className="text-4xl">{s.icon}</span>
              <span className="font-semibold leading-tight">{s.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="work_date">2. Ngày làm</label>
        <input id="work_date" name="work_date" type="date" min={today} defaultValue={defaultDate} className="input" required />
      </div>

      <div>
        <span className="label">3. Cần mấy người?</span>
        <div className="flex items-center gap-3">
          <button type="button" className="h-14 w-14 rounded-2xl bg-white text-3xl shadow-sm" onClick={() => setWorkers((n) => Math.max(1, n - 1))} aria-label="Bớt 1 người">−</button>
          <input name="workers_needed" type="number" min={1} max={100} inputMode="numeric" className="input text-center text-2xl font-bold" value={workers} onChange={(e) => setWorkers(Math.max(1, Number(e.target.value) || 1))} />
          <button type="button" className="h-14 w-14 rounded-2xl bg-white text-3xl shadow-sm" onClick={() => setWorkers((n) => Math.min(100, n + 1))} aria-label="Thêm 1 người">+</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="commune">4. Ở xã</label>
          <input id="commune" name="commune" className="input" defaultValue={defaultCommune} required />
        </div>
        <div>
          <label className="label" htmlFor="wage_note">Tiền công</label>
          <input id="wage_note" name="wage_note" className="input" placeholder="300k/ngày" />
        </div>
      </div>

      <LocationPicker
        defaultLat={defaultLat}
        defaultLng={defaultLng}
        title="📍 Chỗ làm việc"
        hint="Mặc định là vị trí trong hồ sơ. Chọn trên bản đồ nếu ruộng cần làm ở chỗ khác."
      />

      <div>
        <span className="label">Ghi chú (bấm 🎤 để nói)</span>
        <VoiceTextarea name="note" placeholder="Ví dụ: 3 công lúa, có bao cơm trưa" />
      </div>

      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang đăng..." : "Đăng việc"}
      </button>
    </form>
  );
}
