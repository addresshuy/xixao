"use client";

import { useState } from "react";
import { callMarket } from "@/app/cho/don/actions";
import { AskCall } from "./ask-call";
import { ContactButtons } from "./contact-buttons";

/**
 * Gọi / Zalo về một tin bán hoặc tin cần mua. Bấm là bên kia nhận được tên và số của mình;
 * nếu một bên là thương lái thì app hỏi "Chốt giá được chưa?" để hai bên khỏi quên ghi lại.
 */
export function MarketContact({ toId, phone, name, listing = null, request = null, lot, buying, again = false }: {
  toId: string;
  phone: string | null;
  name?: string | null;
  listing?: string | null;
  request?: string | null;
  /** "Khoai lang Tím Nhật, 2 tấn" */
  lot: string;
  /** Mình là bên mua. */
  buying: boolean;
  again?: boolean;
}) {
  const [call, setCall] = useState<number | null>(null);
  const [said, setSaid] = useState<"chua" | "khong" | null>(null);
  const who = name ?? (buying ? "chủ ruộng" : "thương lái");
  return (
    <div className="flex w-full flex-col gap-2" data-testid="market-contact">
      <ContactButtons
        toId={toId}
        phone={phone}
        again={again}
        onTap={(channel) => {
          void callMarket(toId, { listing, request }, channel).then((id) => {
            setSaid(null);
            setCall(id);
          }).catch(() => {});
        }}
      />
      {call != null && !said && (
        <AskCall
          callId={call}
          sub={`Bạn vừa gọi ${who}`}
          title="Chốt giá được chưa?"
          detail={lot}
          yes="Chốt rồi, ghi giá"
          yesHref={`/cho/chot?${listing ? `tin=${listing}` : `can=${request}`}&voi=${toId}`}
          later="Chưa, còn gọi lại"
          no={buying ? "Không mua" : "Không bán"}
          onDone={setSaid}
        />
      )}
      {said === "chua" && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950" role="status">Chưa chốt cũng không sao. Chốt được thì mở <b>Tôi</b>, <b>Đã gọi, đã nhắn</b> để ghi giá.</p>}
      {said === "khong" && <p className="rounded-2xl bg-stone-50 p-3" role="status">Đã ghi là {buying ? "không mua" : "không bán"}.</p>}
    </div>
  );
}
