"use client";

import { Ico } from "@/components/ico";
import { Minus, Plus, X } from "lucide-react";
import { startTransition, useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { MoneyField } from "@/components/number-field";
import { formatVND, parseTypedMoney, type MoneyUnit } from "@/lib/money";
import { norm } from "@/lib/pests";
import type { Customer } from "@/lib/shop-sales";
import { num2, qtyText, unitOf } from "@/lib/supply-groups";
import { useFormAction } from "@/lib/use-form-action";
import { addSale, type SaleState } from "../actions";
import { ShipFields, tile } from "../ship-fields";

export type SaleProduct = { id: string; name: string; pack: string | null; price: number | null; have: number | null };
type Line = { p: SaleProduct; qty: string; price: string };

const toNum = (s: string) => Number(s.trim().replace(",", "."));
const inNgan = (n: number | null) => (n == null ? "" : n >= 1e7 ? n.toLocaleString("vi-VN") : String(n / 1000).replace(".", ","));
const SHOW = 6;

/** Ghi bán hàng: chọn món, số lượng, giá đã bớt; ai mua; giao hay tự lấy; trả đủ hay còn thiếu. */
export function SaleForm({ products, customers, today, start }: { products: SaleProduct[]; customers: Customer[]; today: string; start: string | null }) {
  const [id] = useState(() => crypto.randomUUID());
  const [lines, setLines] = useState<Line[]>(() => products.filter((p) => p.id === start).map((p) => ({ p, qty: "1", price: inNgan(p.price) })));
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pay, setPay] = useState<"du" | "phan" | "chua">("du");
  const [paid, setPaid] = useState("");
  const [unit, setUnit] = useState<MoneyUnit>("ngan");
  const [fee, setFee] = useState(0);
  const [state, action, pending] = useFormAction<SaleState>(addSale, null);

  const set = (i: number, o: Partial<Line>) => setLines((l) => l.map((x, k) => (k === i ? { ...x, ...o } : x)));
  const rows = lines.map((l) => {
    const qty = toNum(l.qty), price = parseTypedMoney(l.price, "ngan");
    const good = qty >= 0.01 && typeof price === "number";
    return { ...l, n: qty, v: typeof price === "number" ? price : null, good, sum: good ? Math.round(qty * price) : 0 };
  });
  const total = rows.reduce((s, r) => s + r.sum, 0) + fee;
  const part = parseTypedMoney(paid, unit);
  const paying = pay === "du" ? total : pay === "chua" ? 0 : typeof part === "number" ? part : 0;
  const picked = new Set(lines.map((l) => l.p.id));
  const found = products.filter((p) => !picked.has(p.id) && (!q.trim() || norm(`${p.name} ${p.pack ?? ""}`).includes(norm(q))));
  const known = name.trim() || phone.trim() ? customers.filter((c) => (norm(c.name).includes(norm(name)) && (c.phone ?? "").includes(phone.trim())) && !(c.name === name && (c.phone ?? "") === phone)) : customers;
  const bad = !rows.length || rows.some((r) => !r.good) || (pay === "phan" && (typeof part !== "number" || part <= 0 || part > total));

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("id", id);
        fd.set("items", JSON.stringify(rows.map((r) => ({ id: r.p.id, qty: r.n, price: r.v }))));
        fd.set("paid", `${paying}đ`);
        startTransition(() => action(fd));
      }}
    >
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">1. Bán món gì?</h2>
        {rows.map((r, i) => (
          <div key={r.p.id} className="card flex flex-col gap-3" data-testid="sale-line">
            <div className="flex items-start justify-between gap-2">
              <span><b className="block text-lg leading-tight">{r.p.name}</b>{r.p.pack && <span className="text-stone-700">{r.p.pack}</span>}</span>
              <button type="button" className="-mt-1 -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-stone-100" aria-label={`Bỏ ${r.p.name}`} onClick={() => setLines((l) => l.filter((_, k) => k !== i))}><X aria-hidden className="h-6 w-6" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-stone-700">Số lượng{unitOf(r.p.pack) && ` (${unitOf(r.p.pack)})`}</span>
                <div className="mt-1 flex items-center rounded-2xl border border-stone-300">
                  <button type="button" className="flex h-13 w-11 shrink-0 items-center justify-center" aria-label="Bớt một" onClick={() => set(i, { qty: num2(Math.max(1, (r.n || 0) - 1)).replace(/\./g, "") })}><Minus aria-hidden className="h-6 w-6" /></button>
                  <input inputMode="decimal" value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} aria-label={`Số lượng ${r.p.name}`} className="h-13 w-full min-w-0 bg-transparent text-center text-xl font-bold outline-none" />
                  <button type="button" className="flex h-13 w-11 shrink-0 items-center justify-center" aria-label="Thêm một" onClick={() => set(i, { qty: num2((r.n || 0) + 1).replace(/\./g, "") })}><Plus aria-hidden className="h-6 w-6" /></button>
                </div>
              </div>
              <label>
                <span className="text-stone-700">Giá một {unitOf(r.p.pack) || "món"}</span>
                <span className="mt-1 flex items-center rounded-2xl border border-stone-300 pr-3">
                  <input inputMode="decimal" value={r.price} onChange={(e) => set(i, { price: e.target.value })} aria-label={`Giá bán ${r.p.name}`} className="h-13 w-full min-w-0 bg-transparent px-3 text-xl font-bold outline-none" />
                  <span className="text-stone-700">ngàn</span>
                </span>
              </label>
            </div>
            <p className="flex items-baseline justify-between gap-2">
              <span className={r.p.have != null && r.n > r.p.have ? "font-semibold text-amber-800" : "text-stone-700"}>
                {r.p.have == null ? "Chưa theo dõi kho món này" : r.n > r.p.have ? `Trong kho chỉ còn ${qtyText(r.p.have, r.p.pack)}` : `Trong kho còn ${qtyText(r.p.have, r.p.pack)}`}
              </span>
              <b className="shrink-0 text-lg">{r.good ? formatVND(r.sum) : "Chưa đủ số"}</b>
            </p>
          </div>
        ))}
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={rows.length ? "Thêm món khác" : "Gõ tên món"} aria-label="Tìm món đã bán" />
        {(rows.length === 0 || q.trim()) && (
          <ul className="flex flex-col gap-2">
            {found.slice(0, SHOW).map((p) => (
              <li key={p.id}>
                <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-2 text-left"
                  onClick={() => { setLines((l) => [...l, { p, qty: "1", price: inNgan(p.price) }]); setQ(""); }}>
                  <span><b className="block leading-tight">{p.name}</b><span className="text-stone-700">{[p.pack, p.have != null && `còn ${num2(p.have)}`].filter(Boolean).join(", ")}</span></span>
                  <span className="shrink-0 font-semibold">{p.price != null ? formatVND(p.price) : ""}</span>
                </button>
              </li>
            ))}
            {found.length > SHOW && <li className="text-stone-700">Còn {found.length - SHOW} món nữa, gõ tên để tìm.</li>}
            {!found.length && <li className="text-stone-700">Không thấy món này trong cửa hàng.</li>}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">2. Ai mua?</h2>
        <input name="buyer_name" className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên khách, ví dụ Chú Tư" aria-label="Tên khách" autoComplete="off" />
        <input name="buyer_phone" className="input" inputMode="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Số điện thoại" aria-label="Số điện thoại khách" autoComplete="off" />
        {known.length > 0 && (
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Khách quen">
            {known.slice(0, 10).map((c) => (
              <button key={c.name + c.phone} type="button" className="chip whitespace-nowrap" onClick={() => { setName(c.name); setPhone(c.phone ?? ""); }}>{c.name}</button>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">3. Giao hàng</h2>
        <ShipFields today={today} onFee={(f, u, adds) => { const v = parseTypedMoney(f, u); setFee(adds && typeof v === "number" ? v : 0); }} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">4. Khách trả tiền</h2>
        <p className="flex items-baseline justify-between rounded-2xl bg-mint p-4"><span className="font-semibold">Tổng cộng{fee > 0 ? " (có tiền chở)" : ""}</span><b className="text-2xl text-brand-dark" data-testid="sale-total">{formatVND(total)}</b></p>
        <div className="grid grid-cols-3 gap-2">
          {([["du", "Trả đủ"], ["phan", "Trả một phần"], ["chua", "Chưa trả"]] as const).map(([v, t]) => (
            <label key={v} className={tile}>
              <input type="radio" name="pay" value={v} className="sr-only" checked={pay === v} onChange={() => setPay(v)} />
              {t}
            </label>
          ))}
        </div>
        {pay === "phan" && <MoneyField label="Khách đưa trước" name="paid_typed" value={paid} onChange={setPaid} unit={unit} onUnit={setUnit} placeholder="500" />}
        {pay !== "du" && total > 0 && <p className="text-lg">Còn thiếu <b className="text-red-700">{formatVND(Math.max(0, total - paying))}</b></p>}
        {pay === "phan" && typeof part === "number" && part > total && <p className="font-semibold text-red-700">Nhiều hơn tổng tiền rồi.</p>}
      </section>

      <section>
        <span className="label">Ngày bán</span>
        <DateQuick label="Ngày bán" name="sold_on" today={today} defaultValue={today} past />
      </section>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending || bad}>{pending ? "Đang lưu..." : <><Ico e="✔" /> Ghi vào sổ</>}</button>
    </form>
  );
}
