"use client";

import { Ico } from "@/components/ico";
import { useMemo, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { formatVND } from "@/lib/money";
import { logInput, type FormState } from "../actions";

export type LogPlot = { id: string; name: string; crop: string; cropLabel: string; harvest: string; harvestLabel: string; cong: number | null; pests: { key: string; name: string; drugs: string[] }[] };
export type LogItem = { key: string; kind: "thuoc" | "phan"; label: string; unit: string; price: number; perCong: number; phi: number };

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Ghi lần phun / bón: chọn thửa, thuốc hoặc phân, số lượng, ngày; tự tính tiền và ngày hết cách ly. */
export function LogForm({ plots, items, today, init }: { plots: LogPlot[]; items: LogItem[]; today: string; init: { plot: string; kind: "thuoc" | "phan"; item: string; pest: string; qty: string } }) {
  const [state, action, pending] = useFormAction<FormState>(logInput, null);
  const [plotId, setPlotId] = useState(init.plot);
  const [kind, setKind] = useState(init.kind);
  const [item, setItem] = useState(init.item);
  const [pest, setPest] = useState(init.pest);
  const [used, setUsed] = useState(today);
  const plot = plots.find((p) => p.id === plotId) ?? plots[0];
  // Thuốc của sâu bệnh đang chọn lên đầu
  const list = useMemo(() => {
    const pestDrugs = plot.pests.find((p) => p.key === pest)?.drugs ?? [];
    return items.filter((i) => i.kind === kind).sort((a, b) => Number(pestDrugs.includes(b.key)) - Number(pestDrugs.includes(a.key)));
  }, [items, kind, plot, pest]);
  const cur = list.find((i) => i.key === item) ?? null;
  const suggestQty = cur ? (cur.kind === "thuoc" ? Math.ceil(cur.perCong * (plot.cong ?? 1)) : "") : "";
  const [qty, setQty] = useState(init.qty || String(suggestQty));
  const [costEdited, setCostEdited] = useState<string | null>(null);
  const q = Number(qty.replace(",", "."));
  const autoCost = cur && Number.isFinite(q) && q > 0 ? Math.round((q * cur.price) / 1000) * 1000 : 0;
  const safe = cur?.kind === "thuoc" ? addDays(used, cur.phi) : null;
  const pick = (k: string) => {
    setItem(k);
    setCostEdited(null);
    const n = items.find((i) => i.key === k);
    if (n?.kind === "thuoc") setQty(String(Math.ceil(n.perCong * (plot.cong ?? 1))));
  };

  return (
    <form action={action} className="flex flex-col gap-4" data-testid="log-form">
      <input type="hidden" name="kind" value={kind} />
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-stone-200">
        <label>
          <span className="label">Thửa</span>
          <select name="plot" value={plot.id} onChange={(e) => { setPlotId(e.target.value); setPest(""); }} className="input">
            {plots.map((p) => (
              <option key={p.id} value={p.id}>{p.name}, {p.cropLabel}</option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Ghi gì">
          {(["thuoc", "phan"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => { setKind(k); setItem(""); setQty(""); setCostEdited(null); }}
              className="min-h-12 rounded-full border border-stone-300 bg-white text-lg font-semibold aria-pressed:border-brand aria-pressed:bg-mint aria-pressed:text-brand-dark"
            >
              {k === "thuoc" ? <><Ico e="💧" /> Phun thuốc</> : <><Ico e="🧪" /> Bón phân</>}
            </button>
          ))}
        </div>
        {kind === "thuoc" && plot.pests.length > 0 && (
          <label>
            <span className="label">Trị sâu bệnh gì (không bắt buộc)</span>
            <select name="pest" value={pest} onChange={(e) => setPest(e.target.value)} className="input">
              <option value="">— Không ghi —</option>
              {plot.pests.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
            </select>
          </label>
        )}
        <label>
          <span className="label">{kind === "thuoc" ? "Thuốc đã phun" : "Phân đã bón"}</span>
          <select name="item" value={cur?.key ?? ""} onChange={(e) => pick(e.target.value)} required className="input">
            <option value="" disabled>— Chọn —</option>
            {list.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label>
            <span className="label">Ngày</span>
            <input type="date" name="used_on" value={used} max={today} onChange={(e) => setUsed(e.target.value)} required className="input min-w-0" />
          </label>
          <label>
            <span className="label">Số {cur?.unit ?? (kind === "thuoc" ? "gói, chai" : "kg")}</span>
            <input name="qty" inputMode="decimal" value={qty} onChange={(e) => { setQty(e.target.value); setCostEdited(null); }} required className="input min-w-0" />
          </label>
        </div>
        <label>
          <span className="label">Tiền đã mua (cộng vào Chi của thửa)</span>
          <input name="cost" inputMode="decimal" value={costEdited ?? (autoCost ? String(autoCost) : "")} onChange={(e) => setCostEdited(e.target.value)} placeholder="VD 224 = 224 ngàn" className="input" />
          {autoCost > 0 && costEdited == null && <span className="mt-1 block text-sm text-stone-600">Tự tính theo giá quanh đây, sửa nếu khác.</span>}
        </label>
      </section>

      {safe && (
        <section className={`rounded-2xl p-4 ${safe <= plot.harvest ? "bg-green-50" : "bg-red-50"}`} data-testid="phi-note">
          <p className="text-lg font-bold">Cách ly {cur!.phi} ngày: thu hoạch được từ {dm(safe)}</p>
          <p>
            {safe <= plot.harvest
              ? `Dự kiến thu ngày ${plot.harvestLabel}, đã ngưng thuốc đủ ngày.`
              : `Dự kiến thu ngày ${plot.harvestLabel}, CHƯA ngưng thuốc đủ ngày. Nên lùi ngày thu hoặc chọn thuốc cách ly ngắn hơn.`}
          </p>
        </section>
      )}

      <label className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 border border-stone-200">
        <span>
          <b className="block text-lg">Cho người mua thấy</b>
          <span className="text-stone-600">Hiện trên tin bán ở Chợ: thuốc, phân đã dùng và ngày. Không hiện tiền.</span>
        </span>
        <input type="checkbox" name="public" defaultChecked className="h-7 w-7 shrink-0 accent-green-700" />
      </label>

      {state?.error && <p className="rounded-xl bg-red-50 p-3 font-semibold text-red-800" role="alert">{state.error}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Đang lưu…" : autoCost || costEdited ? `Lưu, cộng ${costEdited ? "tiền" : formatVND(autoCost)} vào Chi` : "Lưu vào nhật ký"}
      </button>
    </form>
  );
}
