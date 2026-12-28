"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { CropThumb } from "@/components/crop-thumb";
import { cropIcon, formatQty, type BuyRequest } from "@/lib/market";
import { marketKey } from "@/lib/market-crops";
import { formatVND, parseTypedMoney } from "@/lib/money";
import { needQty } from "@/lib/retail";
import { quickBuy } from "./actions";

const show = (p: number | null) => (p == null ? "" : String(p / 1000).replace(".", ","));

/** Một loại trên quầy: giá mua, cần bao nhiêu, còn thiếu bao nhiêu, đang mua hay đủ hàng. */
export function ItemRow({ r, offered, need }: { r: BuyRequest; offered: { n: number; kg: number }; need: { label: string; have: number; lack: number } | null }) {
  const [min, setMin] = useState(show(r.price_min));
  const [max, setMax] = useState(show(r.price_max));
  const [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const a = parseTypedMoney(min, "ngan");
  const b = parseTypedMoney(max, "ngan");
  const changed = a !== r.price_min || b !== r.price_max;
  const open = r.status === "open";
  const name = [r.crop_label, r.variety].filter(Boolean).join(" ");
  const send = (change: Parameters<typeof quickBuy>[1]) =>
    start(async () => {
      setMsg(null);
      const x = await quickBuy(r.id, change).catch(() => ({ error: "Chưa lưu được, bạn thử lại nhé." }));
      setMsg(x.error ? { bad: true, text: x.error } : { bad: false, text: "Đã lưu." });
    });
  const box = "flex min-w-0 flex-1 items-center rounded-2xl border border-stone-300 pr-3 focus-within:border-brand";
  const input = "min-h-13 w-full min-w-0 rounded-2xl bg-transparent px-3 text-xl font-bold outline-none placeholder:text-base placeholder:font-normal";
  return (
    <li className={`card flex flex-col gap-3 ${open ? "" : "bg-stone-50!"}`} data-testid="my-item">
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={marketKey(r.crop, r.crop_label)} icon={cropIcon(r.crop)} size="h-12 w-12" text="text-3xl" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-tight font-bold">{name}</h3>
          <p className="text-stone-600">Cần {needQty(r)}</p>
        </div>
        <Link href={`/cho/can-mua/moi?sua=${r.id}`} aria-label={`Sửa ${name}`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-stone-900"><Pencil aria-hidden className="h-6 w-6" /></Link>
      </div>
      {open && need && (
        <div className="flex flex-col gap-1" data-testid="my-need">
          <span className="block h-3 overflow-hidden rounded-full bg-stone-100" aria-hidden><span className={`block h-full rounded-full ${need.lack ? "bg-amber-400" : "bg-brand"}`} style={{ width: `${Math.min(100, Math.round((need.have / Number(r.quantity_kg)) * 100))}%` }} /></span>
          <p className={`font-bold ${need.lack ? "text-amber-900" : "text-brand-dark"}`}>{need.label ? `${need.label} ` : ""}{need.lack ? `${need.label ? "còn thiếu" : "Còn thiếu"} ${formatQty(need.lack)}` : need.label ? "đủ hàng" : "Đủ hàng"}</p>
        </div>
      )}
      {offered.n > 0 && <Link href={`/cho/can-mua/${r.id}`} className="flex min-h-12 items-center justify-between rounded-2xl border border-amber-300 bg-amber-50 px-4 font-bold">{offered.n} người chào, tổng {formatQty(offered.kg)} <span aria-hidden>›</span></Link>}
      <div className="flex items-center gap-2">
        <label className={box}><input value={min} onChange={(e) => setMin(e.target.value)} inputMode="decimal" placeholder="Giá" aria-label={`Giá mua ${name}`} className={input} /></label>
        <span>tới</span>
        <label className={box}><input value={max} onChange={(e) => setMax(e.target.value)} inputMode="decimal" placeholder="Hàng đẹp" aria-label={`Giá cao nhất ${name}`} className={input} /></label>
        <span className="shrink-0 text-stone-700">ngàn</span>
      </div>
      {changed ? (
        <button type="button" className="btn-primary" disabled={pending || a === "invalid" || b === "invalid" || a == null} onClick={() => send({ min: a == null || a === "invalid" ? "" : `${a}đ`, max: b == null || b === "invalid" ? "" : `${b}đ` })}>Lưu giá</button>
      ) : (
        <button type="button" aria-pressed={open} disabled={pending} className={open ? "btn-soft" : "btn-line text-stone-700!"} onClick={() => send({ open: !open })}>{open ? "Đang mua. Bấm khi đủ hàng" : "Đã đủ hàng. Bấm để mua lại"}</button>
      )}
      {changed && typeof a === "number" && typeof b !== "string" && <p className="text-stone-700">= {formatVND(a)}{b ? ` tới ${formatVND(b)}` : ""} một ký</p>}
      {msg && !changed && <p role="status" className={msg.bad ? "font-semibold text-red-700" : "text-brand-dark"}>{msg.text}</p>}
      {msg?.bad && changed && <p role="status" className="font-semibold text-red-700">{msg.text}</p>}
    </li>
  );
}
