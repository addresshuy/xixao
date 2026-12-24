import { MessageCircle, Phone } from "lucide-react";
import { localPhone } from "@/lib/constants";

/** Gọi, Zalo tới một số đại lý tự ghi (người có thể không dùng app): không ghi vào nhật ký gọi. */
export function PhoneButtons({ phone, who }: { phone: string; who: string }) {
  const local = localPhone(phone);
  return (
    <div className="grid grid-cols-2 gap-2">
      <a href={`tel:+84${local.slice(1)}`} className="btn-soft px-2!" aria-label={`Gọi ${who}`}><Phone aria-hidden className="h-6 w-6 shrink-0" /> Gọi</a>
      <a href={`https://zalo.me/${local}`} target="_blank" rel="noopener noreferrer" className="btn-line px-2!" aria-label={`Zalo ${who}`}><MessageCircle aria-hidden className="h-6 w-6 shrink-0" /> Zalo</a>
    </div>
  );
}
