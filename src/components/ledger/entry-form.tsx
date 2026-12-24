"use client";

import { Ico } from "@/components/ico";
import { DateQuick } from "@/components/date-quick";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { addEntry, type EntryFormState } from "@/app/thu-chi/actions";
import type { LedgerKind } from "@/lib/ledger";
import { formatVND, parseMoneyInput } from "@/lib/money";

/** Ghi 1 khoản thu / chi: chọn Thu hay Chi, chạm loại, gõ số tiền (ngàn). */
export function EntryForm({
  kinds,
  today,
  refId,
  crop,
  crops,
  title = "+ Ghi thêm khoản",
  startDir = "chi",
}: {
  kinds: { thu: LedgerKind[]; chi: LedgerKind[] };
  today: string;
  refId?: string;
  /** Ghi cho một nông sản (khoá loại cây). */
  crop?: string;
  /** Cho chọn nông sản ngay trong form (sổ chung của chủ ruộng). */
  crops?: { value: string; label: string }[];
  title?: string;
  startDir?: "thu" | "chi";
}) {
  const [dir, setDir] = useState<"thu" | "chi">(startDir);
  const [kind, setKind] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [state, action, pending] = useFormAction<EntryFormState>(async (prev, fd) => {
    const r = await addEntry(prev, fd);
    if (r?.ok) {
      setKind(null);
      setAmount("");
    }
    return r;
  }, null);
  const list = kinds[dir];
  const k = list.find((x) => x.value === kind) ?? null;
  const preview = parseMoneyInput(amount);

  return (
    <section className="rounded-2xl bg-white p-4 border border-stone-200" data-testid="ledger-form">
      <p className="font-semibold">{title}</p>
      <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Thu hay chi">
        {(["thu", "chi"] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={dir === d}
            onClick={() => {
              setDir(d);
              setKind(null);
            }}
            className={`min-h-12 rounded-xl border text-lg font-bold ${dir === d ? (d === "thu" ? "border-green-700 bg-green-50 text-green-800" : "border-red-700 bg-red-50 text-red-800") : "border-stone-200"}`}
          >
            {d === "thu" ? <><Ico e="💰" /> Tiền thu</> : <><Ico e="🧾" /> Tiền chi</>}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {list.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setKind(kind === c.value ? null : c.value)}
            aria-pressed={kind === c.value}
            className={`flex min-h-14 items-center gap-2 rounded-xl border px-3 py-2 text-left font-semibold leading-tight ${kind === c.value ? "border-green-700 bg-green-50" : "border-stone-200 bg-white"}`}
          >
            <span className="text-2xl" aria-hidden>
              <Ico e={c.icon} />
            </span>
            {c.label}
          </button>
        ))}
      </div>
      {k && (
        <form
          className="mt-3 flex flex-col gap-2 rounded-2xl bg-stone-50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
        >
          <input type="hidden" name="dir" value={dir} />
          <input type="hidden" name="kind" value={k.value} />
          {refId && <input type="hidden" name="ref" value={refId} />}
          {crops && (
            <label className="block">
              <span className="font-semibold">Cho nông sản nào?</span>
              <select name="crop" className="input mt-1" defaultValue={crops[0]?.value ?? ""}>
                {crops.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
                <option value="">Khoản chung, không thuộc cây nào</option>
              </select>
            </label>
          )}
          {crop && <input type="hidden" name="crop" value={crop} />}
          <p className="font-bold">
            <Ico e={k.icon} /> {k.label}
          </p>
          <label className="block">
            <span className="text-sm font-semibold">Số tiền (gõ 500 là 500 ngàn, 1,5tr là 1,5 triệu)</span>
            <input name="amount" inputMode="decimal" className="input mt-1 text-center text-2xl font-bold" placeholder="500" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
            {typeof preview === "number" && <span className="mt-1 block text-center">= {formatVND(preview)}</span>}
          </label>
            <input name="note" className="input" placeholder={k.value === "lam_may" ? "Làm cho ai, việc gì" : "Ghi chú (không bắt buộc)"} maxLength={120} />
            <DateQuick label="Ngày thu chi" name="spent_on" today={today} defaultValue={today} past />
          {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
          <button className="btn-primary" disabled={pending}>
            {pending ? "Đang lưu..." : dir === "thu" ? "Lưu khoản thu" : "Lưu khoản chi"}
          </button>
        </form>
      )}
      {state?.ok && !k && <p className="mt-2 font-semibold text-green-800"><Ico e="✅" /> Đã ghi vào sổ</p>}
    </section>
  );
}
