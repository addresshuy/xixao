"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { addCost, deleteCost, type CostFormState } from "../actions";
import { byKind, COST_KINDS, findCostKind, sumCosts, type Cost } from "@/lib/costs";
import { DateQuick } from "@/components/date-quick";
import { MoneyField, NumberField } from "@/components/number-field";
import { formatMoneyShort, parseTypedMoney, type MoneyUnit } from "@/lib/money";

/** Chi phí của thửa và tiền lời: thu dự kiến − chi. Công nhà tính riêng. */
export function CostCard({ plotId, costs, today, seedHint }: { plotId: string; costs: Cost[]; revenue?: number | null; today: string; seedHint: string | null }) {
  const [kind, setKind] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [days, setDays] = useState("");
  const [perDay, setPerDay] = useState("300");
  const [unit, setUnit] = useState<MoneyUnit>("ngan");
  const [perUnit, setPerUnit] = useState<MoneyUnit>("ngan");
  const [state, action, pending] = useFormAction<CostFormState>(async (prev, fd) => {
    const r = await addCost(prev, fd);
    if (r?.ok) {
      setKind(null);
      setAmount("");
      setDays("");
    }
    return r;
  }, null);

  const sum = sumCosts(costs);
  const groups = byKind(costs);
  const k = kind ? findCostKind(kind) : null;
  const famPreview = (() => {
    const d = Number(days.replace(",", "."));
    const p = parseTypedMoney(perDay, perUnit);
    return Number.isFinite(d) && d > 0 && typeof p === "number" ? d * p : null;
  })();

  return (
    <section className="rounded-2xl bg-white p-4 border border-stone-200">
      <p className="text-stone-600">Tổng chi</p>
      <p className="text-3xl font-bold text-red-800">{formatMoneyShort(sum.all)}</p>
      {sum.family > 0 && (
        <p className="text-stone-600">
          Tiền mặt {formatMoneyShort(sum.cash)}, công nhà {formatMoneyShort(sum.family)}
        </p>
      )}

      {groups.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-100">
          {groups.map((g) => (
            <li key={g.value} className="flex items-center justify-between gap-2 py-2">
              <span>
                <Ico e={g.icon} /> {g.label}
              </span>
              <b>{formatMoneyShort(g.total)}</b>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 font-semibold">+ Ghi khoản chi (chạm 1 loại)</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {COST_KINDS.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setKind(kind === c.value ? null : c.value)}
            aria-pressed={kind === c.value}
            className={`flex min-h-14 items-center gap-2 rounded-xl border-2 px-3 py-2 text-left font-semibold leading-tight ${
              kind === c.value ? "border-green-700 bg-green-50" : "border-stone-200 bg-white"
            }`}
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
          <input type="hidden" name="plot_id" value={plotId} />
          <input type="hidden" name="kind" value={k.value} />
          <p className="font-bold">
            <Ico e={k.icon} /> {k.label}
            {k.hint && <span className="font-normal text-stone-600"> ({k.hint})</span>}
          </p>
          {k.value === "cong_nha" ? (
            <>
              <NumberField label="Nhà mình làm mấy ngày?" name="days" value={days} onChange={setDays} unit="ngày công" placeholder="3" />
              <MoneyField label="Tính một ngày công" name="per_day" value={perDay} onChange={setPerDay} unit={perUnit} onUnit={setPerUnit} />
              {famPreview != null && (
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl bg-white px-4 py-3">
                  <span className="font-semibold">Tổng công nhà</span>
                  <b className="text-2xl text-red-800">{formatMoneyShort(famPreview)}</b>
                </p>
              )}
            </>
          ) : (
            <MoneyField label="Số tiền" name="amount" value={amount} onChange={setAmount} unit={unit} onUnit={setUnit} placeholder={k.value === "giong" && seedHint ? seedHint : "500"} autoFocus />
          )}
          <input name="note" className="input" placeholder="Ghi chú (không bắt buộc)" aria-label="Ghi chú" maxLength={120} />
          <p className="text-lg leading-tight font-semibold">Chi ngày nào?</p>
          <DateQuick label="Ngày chi" name="spent_on" today={today} defaultValue={today} past />
          {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
          <button className="btn-primary" disabled={pending}>
            {pending ? "Đang lưu..." : "Lưu khoản chi"}
          </button>
        </form>
      )}
      {state?.ok && !k && <p className="mt-2 font-semibold text-green-800"><Ico e="✅" /> Đã ghi khoản chi</p>}

      {costs.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer font-semibold text-stone-700">Xem từng khoản ({costs.length})</summary>
          <ul className="mt-2 divide-y divide-stone-100">
            {costs.map((c) => {
              const kk = findCostKind(c.kind);
              return (
                <li key={c.id} className="flex items-center gap-2 py-2">
                  <span className="text-xl" aria-hidden>
                    <Ico e={kk?.icon} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">
                      {kk?.label}, {formatMoneyShort(Number(c.amount))}
                    </p>
                    <p className="truncate text-sm text-stone-600">
                      {c.spent_on.split("-").reverse().join("/")}
                      {c.note ? `, ${c.note}` : ""}
                    </p>
                  </div>
                  <form action={deleteCost}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="rounded-lg px-2 py-1 text-red-700 underline" aria-label={`Xoá khoản ${kk?.label}`}>
                      Xoá
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
