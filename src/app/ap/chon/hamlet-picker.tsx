"use client";

import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { chooseHamlet, type HamletState } from "../actions";

/** Chọn ấp: các ấp đã có người chọn trong xã (kèm số nhà), hoặc gõ tên ấp khác. */
export function HamletPicker({
  hamlets,
  current,
  back,
}: {
  hamlets: { id: string; name: string; homes: number }[];
  current: string | null;
  back: string | null;
}) {
  const [state, action, pending] = useFormAction<HamletState>(chooseHamlet, null);
  const [sel, setSel] = useState<string>(current ?? hamlets[0]?.id ?? "moi");
  const [name, setName] = useState("");
  const picked = hamlets.find((h) => h.id === sel);
  return (
    <form action={action} className="flex flex-col gap-3">
      {back && <input type="hidden" name="back" value={back} />}
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Ấp nhà mình">
        {hamlets.map((h) => (
          <label
            key={h.id}
            className="flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-2 has-[:checked]:border-brand has-[:checked]:bg-mint"
          >
            <input type="radio" name="hamlet_id" value={h.id} checked={sel === h.id} onChange={() => setSel(h.id)} className="sr-only" />
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-extrabold text-white" aria-hidden>
              {h.name.replace(/^(Ấp|Khóm|Xóm|Thôn)\s+/i, "")[0]?.toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-lg leading-tight">{h.name}</b>
              <span className="text-stone-600">{h.homes > 0 ? `${h.homes} nhà đang dùng` : "Chưa ai dùng"}</span>
            </span>
            {sel === h.id && <span className="font-bold text-brand">Đã chọn</span>}
          </label>
        ))}
        <label className="flex min-h-16 cursor-pointer flex-col gap-2 rounded-2xl border-2 border-dashed border-brand bg-white px-4 py-3 has-[:checked]:bg-mint">
          <span className="flex items-center gap-2 text-lg font-bold text-brand">
            <input type="radio" name="hamlet_id" value="moi" checked={sel === "moi"} onChange={() => setSel("moi")} className="h-5 w-5 accent-green-700" />
            {hamlets.length ? "Ấp khác, chưa có trong danh sách" : "Gõ tên ấp nhà mình"}
          </span>
          {sel === "moi" && (
            <input
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              placeholder="Ví dụ: Ấp Phú Hoà"
              maxLength={60}
              autoFocus
              aria-label="Tên ấp"
            />
          )}
        </label>
      </div>
      <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Người ngoài ấp chỉ thấy tên ấp, không thấy vị trí nhà mình.</p>
      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang lưu..." : sel === "moi" ? (name.trim() ? `Vào ${name.trim()}` : "Lưu ấp") : `Vào ${picked?.name ?? "ấp"}`}
      </button>
    </form>
  );
}
