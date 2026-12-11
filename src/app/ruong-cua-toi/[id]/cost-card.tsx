"use client";

import { startTransition, useActionState, useState } from "react";
import { addCost, deleteCost, type CostFormState } from "../actions";
import { byKind, COST_KINDS, findCostKind, sumCosts, type Cost } from "@/lib/costs";
import { formatMoneyShort, formatVND, parseMoneyInput } from "@/lib/money";

/** Chi phí của thửa và tiền lời: thu dự kiến − chi. Công nhà tính riêng. */
export function CostCard({ plotId, costs, revenue, today, seedHint }: { plotId: string; costs: Cost[]; revenue: number | null; today: string; seedHint: string | null }) {
  const [kind, setKind] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [days, setDays] = useState("");
  const [perDay, setPerDay] = useState("300");
  const [state, action, pending] = useActionState<CostFormState, FormData>(async (prev, fd) => {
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
    const p = parseMoneyInput(perDay);
    return Number.isFinite(d) && d > 0 && typeof p === "number" ? d * p : null;
  })();
  const amtPreview = parseMoneyInput(amount);

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-xl font-bold">🧾 Chi phí bỏ ra</h2>
      <p className="text-3xl font-bold text-red-800">{formatMoneyShort(sum.all)}</p>
      {sum.family > 0 && (
        <p className="text-stone-600">
          Tiền mặt {formatMoneyShort(sum.cash)} · công nhà {formatMoneyShort(sum.family)}
        </p>
      )}

      {revenue != null && (
        <div className="mt-3 rounded-2xl bg-green-50 p-3">
          <p className="text-green-900">
            Thu dự kiến {formatMoneyShort(revenue)} − chi {formatMoneyShort(sum.cash)}
          </p>
          <p className={`text-2xl font-bold ${revenue - sum.cash >= 0 ? "text-green-800" : "text-red-700"}`}>
            {revenue - sum.cash >= 0 ? "Lời" : "Lỗ"} {formatMoneyShort(Math.abs(revenue - sum.cash))}
          </p>
          {sum.family > 0 && (
            <p className="text-stone-700">
              Nếu tính cả công nhà: {revenue - sum.all >= 0 ? "lời" : "lỗ"} {formatMoneyShort(Math.abs(revenue - sum.all))}
            </p>
          )}
        </div>
      )}

      {groups.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-100">
          {groups.map((g) => (
            <li key={g.value} className="flex items-center justify-between gap-2 py-2">
              <span>
                {g.icon} {g.label}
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
              {c.icon}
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
            {k.icon} {k.label}
            {k.hint && <span className="font-normal text-stone-600"> ({k.hint})</span>}
          </p>
          {k.value === "cong_nha" ? (
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-sm font-semibold">Số ngày công</span>
                <input name="days" inputMode="decimal" className="input mt-1 text-center text-xl font-bold" placeholder="3" value={days} onChange={(e) => setDays(e.target.value)} />
              </label>
              <label className="block">
                <span className="text-sm font-semibold">Tiền 1 công (ngàn)</span>
                <input name="per_day" inputMode="decimal" className="input mt-1 text-center text-xl font-bold" value={perDay} onChange={(e) => setPerDay(e.target.value)} />
              </label>
              {famPreview != null && <p className="col-span-2 text-center">= {formatVND(famPreview)}</p>}
            </div>
          ) : (
            <label className="block">
              <span className="text-sm font-semibold">Số tiền (gõ 500 là 500 ngàn, 1,5tr là 1,5 triệu)</span>
              <input name="amount" inputMode="decimal" className="input mt-1 text-center text-2xl font-bold" placeholder={k.value === "giong" && seedHint ? seedHint : "500"} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
              {typeof amtPreview === "number" && <span className="mt-1 block text-center">= {formatVND(amtPreview)}</span>}
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input name="note" className="input" placeholder="Ghi chú (không bắt buộc)" maxLength={120} />
            <input name="spent_on" type="date" defaultValue={today} max={today} className="input" aria-label="Ngày chi" />
          </div>
          {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
          <button className="btn-primary" disabled={pending}>
            {pending ? "Đang lưu..." : "Lưu khoản chi"}
          </button>
        </form>
      )}
      {state?.ok && !k && <p className="mt-2 font-semibold text-green-800">✅ Đã ghi khoản chi</p>}

      {costs.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer font-semibold text-stone-700">Xem từng khoản ({costs.length})</summary>
          <ul className="mt-2 divide-y divide-stone-100">
            {costs.map((c) => {
              const kk = findCostKind(c.kind);
              return (
                <li key={c.id} className="flex items-center gap-2 py-2">
                  <span className="text-xl" aria-hidden>
                    {kk?.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">
                      {kk?.label} · {formatMoneyShort(Number(c.amount))}
                    </p>
                    <p className="truncate text-sm text-stone-600">
                      {c.spent_on.split("-").reverse().join("/")}
                      {c.note ? ` · ${c.note}` : ""}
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
