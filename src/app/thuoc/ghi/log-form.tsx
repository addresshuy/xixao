"use client";

import { Ico } from "@/components/ico";
import { useMemo, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { MoneyField, NumberField } from "@/components/number-field";
import { formatVND, parseTypedMoney, type MoneyUnit } from "@/lib/money";
import { DrugPicker, type DrugItem, type DrugPick, type OwnDrug } from "./drug-picker";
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
export function LogForm({ plots, items, drugs, own, today, init }: { plots: LogPlot[]; items: LogItem[]; drugs: DrugItem[]; own: OwnDrug[]; today: string; init: { plot: string; kind: "thuoc" | "phan"; item: string; pest: string; qty: string } }) {
  const [state, action, pending] = useFormAction<FormState>(logInput, null);
  const [plotId, setPlotId] = useState(init.plot);
  const [kind, setKind] = useState(init.kind);
  const [fert, setFert] = useState(init.kind === "phan" ? init.item : "");
  const [drug, setDrug] = useState<DrugPick | null>(() => {
    const d = init.kind === "thuoc" ? drugs.find((x) => x.key === init.item) : null;
    return d ? { type: "drug", key: d.key, byActive: false, askPhi: false, name: "", phi: String(d.phi) } : null;
  });
  const [pest, setPest] = useState(init.pest);
  const [used, setUsed] = useState(today);
  const plot = plots.find((p) => p.id === plotId) ?? plots[0];
  const ferts = useMemo(() => items.filter((i) => i.kind === "phan"), [items]);
  const pestDrugs = plot.pests.find((p) => p.key === pest)?.drugs ?? [];
  const itemKey = kind === "phan" ? fert : drug?.type === "drug" ? drug.key : "";
  const cur = items.find((i) => i.kind === kind && i.key === itemKey) ?? null;
  const unitName = kind === "phan" ? "kg" : drug?.type === "khac" ? drug.unit : (cur?.unit ?? "gói, chai");
  // Tính theo diện tích thửa: 1,5 gói một công thì 5 công là 8 gói
  const qtyFor = (key: string) => {
    const n = items.find((i) => i.key === key);
    return n?.kind === "thuoc" ? String(Math.ceil(n.perCong * (plot.cong ?? 1))) : "";
  };
  const [qty, setQty] = useState(init.qty || qtyFor(init.item));
  const [cost, setCost] = useState<string | null>(null);
  const [unit, setUnit] = useState<MoneyUnit>("ngan");
  const q = Number(qty.replace(",", "."));
  const autoCost = cur && Number.isFinite(q) && q > 0 ? Math.round((q * cur.price) / 1000) * 1000 : 0;
  const typedCost = cost == null ? null : parseTypedMoney(cost, unit);
  const total = cost == null ? autoCost : typeof typedCost === "number" ? typedCost : 0;
  const phi = kind === "phan" || !drug ? null : drug.type === "drug" && !drug.askPhi ? (cur?.phi ?? null) : /^\d{1,3}$/.test(drug.phi.trim()) ? Number(drug.phi) : null;
  const safe = phi != null ? addDays(used, phi) : null;
  const toAuto = () => {
    setCost(null);
    setUnit("ngan");
  };
  const pickDrug = (d: DrugPick | null) => {
    const before = drug?.type === "drug" ? drug.key : drug?.type;
    const after = d?.type === "drug" ? d.key : d?.type;
    setDrug(d);
    if (before === after) return; // chỉ sửa tên, ngày cách ly
    toAuto();
    setQty(d?.type === "drug" ? qtyFor(d.key) : "");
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
              onClick={() => { setKind(k); setFert(""); setDrug(null); setQty(""); toAuto(); }}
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
        {kind === "thuoc" ? (
          <DrugPicker drugs={drugs} own={own} first={pestDrugs} value={drug} onChange={pickDrug} />
        ) : (
          <label>
            <span className="label">Phân đã bón</span>
            <select name="item" value={fert} onChange={(e) => { setFert(e.target.value); toAuto(); }} required className="input">
              <option value="" disabled>— Chọn —</option>
              {ferts.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
            </select>
          </label>
        )}
        <NumberField label={kind === "thuoc" ? `Đã phun mấy ${unitName}?` : "Đã bón mấy ký?"} name="qty" value={qty} onChange={(v) => { setQty(v); toAuto(); }} unit={unitName} placeholder={kind === "thuoc" ? "5" : "15"} />
        <div>
          <p className="mb-1 text-lg leading-tight font-semibold">{kind === "thuoc" ? "Phun ngày nào?" : "Bón ngày nào?"}</p>
          <DateQuick label={kind === "thuoc" ? "Ngày phun" : "Ngày bón"} name="used_on" today={today} past defaultValue={today} required onChange={setUsed} />
        </div>
        <div>
          <MoneyField label="Tiền đã mua (cộng vào Chi của thửa)" name="cost" value={cost ?? (autoCost ? String(autoCost / 1000).replace(".", ",") : "")} onChange={setCost} unit={unit} onUnit={(u) => { if (cost == null && autoCost) setCost(String(autoCost / (u === "trieu" ? 1e6 : 1e3)).replace(".", ",")); setUnit(u); }} placeholder="140" />
          {autoCost > 0 && cost == null && <p className="px-1 text-sm text-stone-600">Tự tính theo giá quanh đây, sửa nếu khác.</p>}
        </div>
      </section>

      {safe && (
        <section className={`rounded-2xl p-4 ${safe <= plot.harvest ? "bg-green-50" : "bg-red-50"}`} data-testid="phi-note">
          <p className="text-lg font-bold">Cách ly {phi} ngày: thu hoạch được từ {dm(safe)}</p>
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
        {pending ? "Đang lưu…" : total ? `Lưu, cộng ${formatVND(total)} vào Chi` : "Lưu vào nhật ký"}
      </button>
    </form>
  );
}
