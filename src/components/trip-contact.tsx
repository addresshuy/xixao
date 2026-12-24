"use client";

import Link from "next/link";
import { useState } from "react";
import { callTrip } from "@/app/xe-cho/actions";
import { AskCall } from "./ask-call";
import { ContactButtons } from "./contact-buttons";

/** Gọi / Zalo chủ hàng. Bấm là chủ hàng nhận tên, số, loại xe của mình; rồi app hỏi "Nhận chở chưa?". */
export function TripContact({ trip, toId, phone, name, detail, again = false }: { trip: string; toId: string; phone: string | null; name: string | null; detail: string; again?: boolean }) {
  const [call, setCall] = useState<number | null>(null);
  const [said, setSaid] = useState<"chua" | "khong" | null>(null);
  const who = name ?? "Chủ hàng";
  return (
    <div className="flex w-full flex-col gap-2" data-testid="trip-contact">
      <ContactButtons
        toId={toId}
        phone={phone}
        again={again}
        onTap={(channel) => {
          void callTrip(trip, channel).then((id) => {
            setSaid(null);
            setCall(id);
          }).catch(() => {});
        }}
      />
      {call != null && !said && (
        <AskCall callId={call} sub={`Bạn vừa gọi ${who}`} title="Nhận chở chưa?" detail={detail} yes="Nhận rồi, ghi giá" yesHref={`/xe-cho/${trip}/ghi`} later="Chưa chốt, gọi lại sau" no="Không chở" onDone={setSaid} />
      )}
      {call != null && <p className="rounded-2xl bg-mint p-3 text-brand-dark" role="status">{who} đã nhận được tên, số điện thoại và loại xe của bạn. Lỡ máy thì họ gọi lại.</p>}
      {said === "chua" && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950" role="status">Chuyến này nằm trong <Link href="/lich-cho" className="font-semibold underline">Lịch chở</Link>, ghi là chưa chốt.</p>}
      {said === "khong" && <p className="rounded-2xl bg-stone-50 p-3" role="status">Đã ghi là không chở.</p>}
    </div>
  );
}
