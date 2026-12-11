"use client";

import { logContact } from "@/app/lien-he/actions";

/** "84912345678" hoặc "+84912345678" → "0912345678" */
export function localPhone(phone: string) {
  return "0" + phone.replace(/^\+?84/, "");
}

export function ContactButtons({
  toId,
  phone,
  jobId = null,
}: {
  toId: string;
  phone: string | null;
  jobId?: string | null;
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
        className="flex-1 rounded-xl bg-green-700 px-3 py-3 text-center font-semibold text-white"
      >
        📞 Gọi
      </a>
      <a
        href={`https://zalo.me/${local}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track("zalo")}
        className="flex-1 rounded-xl bg-blue-600 px-3 py-3 text-center font-semibold text-white"
      >
        💬 Nhắn Zalo
      </a>
    </>
  );
}
