"use client";

import { useState } from "react";

/** Chép địa chỉ app để dán vào Safari / Chrome khi đang mở trong Zalo, Facebook. */
export function CopyLink() {
  const [msg, setMsg] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin);
      setMsg("Đã chép. Mở Safari rồi dán vào ô địa chỉ.");
    } catch {
      setMsg(`Bạn gõ địa chỉ này vào Safari: ${location.host}`);
    }
  }
  return (
    <div className="mt-3">
      <button type="button" onClick={copy} className="btn-soft w-full">
        Chép địa chỉ app
      </button>
      <p role="status" className="mt-2 text-stone-700">
        {msg}
      </p>
    </div>
  );
}
