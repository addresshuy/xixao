"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { SupplyThumb } from "@/components/supply-thumb";
import { formatVND, parseTypedMoney } from "@/lib/money";
import type { Supply } from "@/lib/supplies";
import { qtyText } from "@/lib/supply-groups";
import { quickUpdate } from "./actions";

/** Ô giá tính theo ngàn; từ 10 triệu trở lên thì ghi đủ số cho khỏi nhầm. */
const show = (p: number | null) => (p == null ? "" : p >= 1e7 ? p.toLocaleString("vi-VN") : String(p / 1000).replace(".", ","));

/** Một món trong cửa hàng: sửa giá, bấm còn hay hết ngay tại chỗ. */
export function ProductRow({ p, have }: { p: Supply; have: number | null }) {
  const [price, setPrice] = useState(show(p.price));
  const [stock, setStock] = useState(p.in_stock);
  const [msg, setMsg] = useState<{ bad: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const typed = parseTypedMoney(price, "ngan");
  const changed = typed !== p.price;
  const send = (change: Parameters<typeof quickUpdate>[1], undo?: () => void) =>
    start(async () => {
      setMsg(null);
      const r = await quickUpdate(p.id, change).catch(() => ({ error: "Chưa lưu được, bạn thử lại nhé." }));
      if (r.error) {
        undo?.();
        setMsg({ bad: true, text: r.error });
      } else setMsg({ bad: false, text: "Đã lưu." });
    });

  return (
    <li className="card flex flex-col gap-3" data-testid="my-product">
      <div className="flex items-center gap-3">
        <SupplyThumb p={p} size="h-16 w-16" icon="text-3xl" />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-tight font-bold">{p.name}</h3>
          <p className="text-stone-600">{[p.pack, p.code && `Mã ${p.code}`].filter(Boolean).join(", ")}</p>
          {have != null && <p className={have <= 0 ? "font-semibold text-red-700" : "font-semibold text-brand-dark"}>{have <= 0 ? "Kho đã hết" : `Trong kho còn ${qtyText(have, p.pack)}`}</p>}
          {p.hidden && <p className="font-semibold text-red-700">Quản trị viên đã ẩn món này</p>}
          {!p.photo && <Link href={`/cua-hang/${p.id}`} className="font-semibold text-amber-800 underline">Thêm hình</Link>}
        </div>
        <Link href={`/cua-hang/${p.id}`} aria-label={`Sửa ${p.name}`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-stone-900">
          <Pencil aria-hidden className="h-6 w-6" />
        </Link>
      </div>
      <div className="flex gap-2">
        <label className="flex min-w-0 flex-1 items-center rounded-2xl border border-stone-300 pr-3 focus-within:border-brand">
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="Gọi hỏi" aria-label={`Giá ${p.name}`} className="min-h-13 w-full min-w-0 rounded-2xl bg-transparent px-4 text-xl font-bold outline-none placeholder:font-normal" />
          <span className="text-stone-700">ngàn</span>
        </label>
        {changed ? (
          <button type="button" className="btn-primary w-auto! px-6!" disabled={pending || typed === "invalid"} onClick={() => send({ price: typed == null ? "" : `${typed}đ` })}>
            Lưu giá
          </button>
        ) : (
          <button type="button" aria-pressed={stock} disabled={pending} className={`${stock ? "btn-soft" : "btn-line text-stone-700!"} w-32`}
            onClick={() => { const v = !stock; setStock(v); send({ in_stock: v }, () => setStock(!v)); }}>
            {stock ? "Còn hàng" : "Hết hàng"}
          </button>
        )}
      </div>
      {changed && <p className={typed === "invalid" ? "font-semibold text-red-700" : "text-stone-700"}>{typed === "invalid" ? "Chỉ gõ số thôi, ví dụ 610." : typed == null ? "Để trống thì bà con thấy “Gọi hỏi giá”." : `= ${formatVND(typed)}`}</p>}
      {msg && !changed && <p role="status" className={msg.bad ? "font-semibold text-red-700" : "text-brand-dark"}>{msg.text}</p>}
    </li>
  );
}
