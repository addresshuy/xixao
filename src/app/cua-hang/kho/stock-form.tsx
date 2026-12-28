"use client";

import { useState, useTransition } from "react";
import { MoneyField, NumberField } from "@/components/number-field";
import { NETWORK_TEXT } from "@/lib/form-errors";
import { parseTypedMoney, type MoneyUnit } from "@/lib/money";
import { packKg, qtyText, readQty, unitOf } from "@/lib/supply-groups";
import { receiveStock } from "../actions";

/** Nhập thêm hoặc đếm lại một món ngay trên điện thoại, khi không muốn mở bảng tính. */
export function StockForm({ id, name, pack, have, cost }: { id: string; name: string; pack: string | null; have: number | null; cost: number | null }) {
  const [mode, setMode] = useState<"nhap" | "kiem">(have == null ? "kiem" : "nhap");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [qty, setQty] = useState("");
  const [byTon, setByTon] = useState(false);
  const big = (cost ?? 0) >= 1e7;
  const [price, setPrice] = useState(cost ? String(cost / (big ? 1e6 : 1e3)).replace(".", ",") : "");
  const [unit, setUnit] = useState<MoneyUnit>(big ? "trieu" : "ngan");
  const [spend, setSpend] = useState(true);
  const [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const n = readQty(byTon ? `${qty} tấn` : qty, pack);
  const good = typeof n === "number" && (mode === "kiem" || n > 0);
  const money = parseTypedMoney(price, unit);
  const word = unitOf(pack) || "món";

  const save = () =>
    start(async () => {
      if (!good || money === "invalid") return;
      setMsg(null);
      const row = mode === "nhap" ? { id, add: n, cost: money, count: null } : { id, add: 0, cost: null, count: n };
      const r = await receiveStock({ key, rows: [row], note: mode === "nhap" ? `Nhập ${qtyText(n, pack)} ${name}`.slice(0, 120) : null, spend: mode === "nhap" && spend }).catch(() => ({ error: NETWORK_TEXT }));
      if (r.error) return setMsg({ bad: true, text: r.error });
      setKey(crypto.randomUUID());
      setQty("");
      setMsg({ bad: false, text: mode === "nhap" ? `Đã nhập thêm ${qtyText(n, pack)}.` : `Đã ghi trong kho có ${qtyText(n, pack)}.` });
    });

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <p className="text-lg"><b>{name}</b>{pack && `, ${pack}`}. {have == null ? "Chưa ghi số trong kho." : `Trong kho còn ${qtyText(have, pack, true)}.`}</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Nhập thêm hay đếm lại">
        {([["nhap", "Nhập thêm"], ["kiem", "Đếm lại kho"]] as const).map(([v, t]) => (
          <button key={v} type="button" aria-pressed={mode === v} className={mode === v ? "btn-primary" : "btn-line"} onClick={() => { setMode(v); setMsg(null); }}>{t}</button>
        ))}
      </div>
      <NumberField
        label={mode === "nhap" ? "Nhập thêm bao nhiêu?" : "Đếm được bao nhiêu?"}
        name="qty"
        value={qty}
        onChange={setQty}
        unit={packKg(pack) ? undefined : word}
        units={packKg(pack) ? [{ value: "cai", label: word.charAt(0).toUpperCase() + word.slice(1) }, { value: "tan", label: "Tấn" }] : undefined}
        unitValue={byTon ? "tan" : "cai"}
        onUnit={(u) => setByTon(u === "tan")}
        bad={n === "invalid"}
        read={typeof n === "number" ? (mode === "nhap" ? `Kho thành ${qtyText((have ?? 0) + n, pack, true)}` : `= ${qtyText(n, pack, true)}`) : n === "invalid" ? "Chỉ gõ số thôi, ví dụ 200." : null}
        placeholder="200"
      />
      {mode === "nhap" && (
        <>
          <MoneyField label={`Giá nhập một ${word} (nếu nhớ)`} name="cost" value={price} onChange={setPrice} unit={unit} onUnit={setUnit} placeholder="560" />
          {good && typeof money === "number" && money > 0 && (
            <label className="flex cursor-pointer items-start gap-3 text-lg">
              <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-[#007e2f]" checked={spend} onChange={(e) => setSpend(e.target.checked)} />
              <span>Ghi {Math.round(n * money).toLocaleString("vi-VN")}đ vào phần chi. Chưa trả tiền cho hãng thì bỏ đánh dấu.</span>
            </label>
          )}
        </>
      )}
      {msg && <p role={msg.bad ? "alert" : "status"} className={msg.bad ? "font-semibold text-red-700" : "rounded-2xl bg-mint p-3 font-semibold text-brand-dark"}>{msg.text}</p>}
      <button className="btn-primary" disabled={pending || !good || money === "invalid"}>{pending ? "Đang lưu..." : "Lưu"}</button>
    </form>
  );
}
