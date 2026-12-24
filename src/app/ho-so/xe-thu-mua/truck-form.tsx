"use client";

import { Check } from "lucide-react";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { Pick } from "@/app/cho/chot/deal-form";
import { Ico } from "@/components/ico";
import { VEHICLES } from "@/lib/market";
import { saveBuyTruck, type TruckState } from "./actions";

export function TruckForm({ has, vehicles, tons }: { has: boolean | null; vehicles: string[]; tons: string }) {
  const [v, setV] = useState<"co" | "khong" | null>(has == null ? null : has ? "co" : "khong");
  const [state, action, pending] = useFormAction<TruckState>(saveBuyTruck, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Xe thu mua"
    >
      <Pick label="Có xe tới lấy hàng không" name="has" value={v} onPick={setV} options={[{ v: "co", t: "Có xe", s: "tôi tới ruộng lấy" }, { v: "khong", t: "Chưa có xe", s: "bà con chở tới" }]} />
      {v === "co" && (
        <>
          <fieldset>
            <legend className="label text-lg!">Xe gì?</legend>
            <div className="grid grid-cols-2 gap-3">
              {VEHICLES.map((x) => (
                <label key={x.value} className="flex min-h-15 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white p-3 text-center font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
                  <input type="checkbox" name="vehicles" value={x.value} defaultChecked={vehicles.includes(x.value)} className="sr-only" />
                  <Ico e={x.icon} /> {x.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <span className="label text-lg!">Chở được bao nhiêu?</span>
            <span className="flex items-center gap-3"><input name="tons" inputMode="decimal" className="input w-32! text-center text-2xl font-bold" defaultValue={tons} placeholder="2,5" /> tấn</span>
          </label>
        </>
      )}
      {v && <p className="rounded-2xl bg-mint p-3 text-brand-dark">{v === "co" ? "Bà con thấy bạn “Có xe, tới ruộng lấy”, khỏi phải tìm xe chở." : "Bà con thấy bạn “Chưa có xe”. Chốt giá xong app giúp họ tìm xe chở tới."}</p>}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending || !v}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Lưu lại"}</button>
    </form>
  );
}
