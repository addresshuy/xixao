"use client";

import { MessageCircle, Phone } from "lucide-react";
import { logContact } from "@/app/lien-he/actions";
import { localPhone } from "@/lib/constants";

/** Hai nút Gọi và Zalo. `again`: "Gọi lại". `onTap` thay việc ghi lượt liên hệ thường (dùng cho tin việc). */
export function ContactButtons({
  toId,
  phone,
  jobId = null,
  again = false,
  onTap,
}: {
  toId: string;
  phone: string | null;
  jobId?: string | null;
  again?: boolean;
  onTap?: (channel: "call" | "zalo") => void;
}) {
  if (!phone) return null;
  const local = localPhone(phone);
  // Không chặn việc mở trình gọi / Zalo: ghi nhận chạy song song.
  const track = onTap ?? ((channel: "call" | "zalo") => void logContact({ toId, jobId, channel }));
  return (
    <div className="grid w-full flex-1 grid-cols-2 gap-2">
      <a href={`tel:+84${local.slice(1)}`} onClick={() => track("call")} className="btn-primary px-2!">
        <Phone aria-hidden className="h-6 w-6 shrink-0" /> {again ? "Gọi lại" : "Gọi"}
      </a>
      <a href={`https://zalo.me/${local}`} target="_blank" rel="noopener noreferrer" onClick={() => track("zalo")} className="btn-soft px-2!">
        <MessageCircle aria-hidden className="h-6 w-6 shrink-0" /> Zalo
      </a>
    </div>
  );
}
