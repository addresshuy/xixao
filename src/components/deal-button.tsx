"use client";

import { ShoppingBasket, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MarketContact } from "./market-contact";

/**
 * Nút "Mua" trên tin bán, "Tôi có hàng bán" trên tin cần mua, ngay ở bảng tin.
 * Bấm thì hiện Gọi / Zalo tại chỗ; muốn xem kỹ hoặc nhắn giá thì mở trang tin.
 */
export function DealButton({ buying, href, toId, phone, name, listing, request, lot, canOffer = false }: {
  buying: boolean;
  /** Trang chi tiết của tin. */
  href: string;
  toId: string;
  phone: string | null;
  name?: string | null;
  listing?: string;
  request?: string;
  lot: string;
  /** Người xem nhắn giá được trên trang tin. */
  canOffer?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const label = buying ? "Mua" : "Tôi có hàng bán";
  const icon = buying ? <ShoppingBasket aria-hidden className="h-6 w-6" /> : <Store aria-hidden className="h-6 w-6" />;
  if (!phone) return <Link href={href} className="btn-primary">{icon} {label}</Link>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn-primary">{icon} {label}</button>;
  return (
    <section className="flex w-full flex-col gap-2 rounded-2xl bg-stone-50 p-3" aria-live="polite" data-testid="deal-box">
      <p>Gọi <b>{name ?? (buying ? "người bán" : "người mua")}</b> để hỏi {buying ? "mua" : "bán"} {lot}</p>
      <MarketContact toId={toId} phone={phone} name={name} listing={listing} request={request} lot={lot} buying={buying} />
      <Link href={href} className="flex min-h-11 items-center justify-center font-semibold text-brand underline">{canOffer ? "Xem kỹ, nhắn giá" : "Xem kỹ tin này"}</Link>
    </section>
  );
}
