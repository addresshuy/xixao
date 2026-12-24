"use client";

import { callShop } from "@/app/cho/vat-tu/actions";
import { ContactButtons } from "./contact-buttons";

/** Gọi / Zalo cho đại lý: đại lý nhận tên, số của người gọi và món đang hỏi. */
export function ShopContact({ shop, phone, product = null }: { shop: string; phone: string | null; product?: string | null }) {
  return <ContactButtons toId={shop} phone={phone} onTap={(channel) => void callShop(shop, product, channel).catch(() => {})} />;
}
