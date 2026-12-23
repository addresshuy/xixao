"use client";

import { Ico } from "@/components/ico";
import { useState } from "react";

/**
 * Chia sẻ link qua Zalo (hoặc app khác): trên điện thoại mở bảng chia sẻ của máy, Zalo nằm trong đó.
 * Máy không hỗ trợ thì chép link để dán vào Zalo. Chưa kết nối Zalo OA.
 */
export function ShareButton({ title, text, path, className, label = "Gửi qua Zalo" }: { title: string; text: string; path: string; className?: string; label?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function share() {
    const url = new URL(path, window.location.origin).toString();
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ title, text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setMsg("Đã chép link. Mở Zalo, dán vào tin nhắn để gửi.");
    } catch {
      setMsg(url);
    }
  }
  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={share} className={className ?? "flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-sky-100 px-4 font-bold text-sky-900"}>
        <span aria-hidden><Ico e="📤" /></span> {label}
      </button>
      {msg && <p role="status" className="text-sm break-all text-stone-700">{msg}</p>}
    </div>
  );
}
