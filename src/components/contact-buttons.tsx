"use client";

import { logContact } from "@/app/lien-he/actions";
import { localPhone } from "@/lib/constants";

export function ContactButtons({
  toId,
  phone,
  jobId = null,
  zalo = false,
}: {
  toId: string;
  phone: string | null;
  jobId?: string | null;
  /** Hiện thêm nút Nhắn Zalo (trang chi tiết). Card trong danh sách chỉ có nút Gọi cho gọn. */
  zalo?: boolean;
}) {
  if (!phone) return null;
  const local = localPhone(phone);
  const track = (channel: "call" | "zalo") => {
    // Không chặn việc mở trình gọi / Zalo: ghi nhận chạy song song.
    void logContact({ toId, jobId, channel });
  };
  return (
    <>
      <a
        href={`tel:+84${local.slice(1)}`}
        onClick={() => track("call")}
        className="btn-soft flex-1"
      >
        📞 Gọi
      </a>
      {zalo && (
      <a
        href={`https://zalo.me/${local}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track("zalo")}
        className="flex min-h-13 flex-1 items-center justify-center rounded-full bg-blue-50 px-4 text-lg font-bold text-blue-800"
      >
        💬 Zalo
      </a>
      )}
    </>
  );
}
