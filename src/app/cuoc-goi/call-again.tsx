"use client";

import { Phone } from "lucide-react";
import { callMarket } from "@/app/cho/don/actions";
import { callShop } from "@/app/cho/vat-tu/actions";
import { logContact } from "@/app/lien-he/actions";
import { callTrip } from "@/app/xe-cho/actions";
import { localPhone } from "@/lib/constants";

/** Nút gọi tròn trên từng dòng. Ghi tiếp vào đúng tin đã gọi, để lần sau app còn hỏi chốt giá chưa. */
export function CallAgain({ toId, phone, name, listing, request, trip, job, shop = null }: { toId: string; phone: string; name: string; listing: string | null; request: string | null; trip: string | null; job: string | null; shop?: { product: string | null } | null }) {
  const track = () => {
    if (listing || request) void callMarket(toId, { listing, request }, "call").catch(() => {});
    else if (trip) void callTrip(trip, "call").catch(() => {});
    else if (shop) void callShop(toId, shop.product, "call").catch(() => {});
    else void logContact({ toId, jobId: job, channel: "call" });
  };
  return (
    <a href={`tel:+84${localPhone(phone).slice(1)}`} onClick={track} aria-label={`Gọi ${name}`} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-white">
      <Phone aria-hidden className="h-7 w-7" />
    </a>
  );
}
