"use client";

import { useEffect } from "react";
import { logAppError } from "@/lib/log-error";

/** Lỗi cả khung app (hiếm): trang riêng, tự có html/body và kiểu chữ. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    logAppError(error);
  }, [error]);
  return (
    <html lang="vi">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fff", color: "#1c1917" }}>
        <title>Xì Xào: có trục trặc</title>
        <main style={{ maxWidth: 420, margin: "0 auto", padding: "64px 20px", textAlign: "center", fontSize: 18 }}>
          <div style={{ fontSize: 56 }} aria-hidden>
            🌧️
          </div>
          <h1 style={{ color: "#007e2f" }}>Có trục trặc nhỏ</h1>
          <p>Xì Xào chưa mở được. Bạn bấm Thử lại nhé.</p>
          <button
            onClick={() => retry()}
            style={{ background: "#007e2f", color: "#fff", border: 0, borderRadius: 999, padding: "14px 28px", fontSize: 18, fontWeight: 700 }}
          >
            Thử lại
          </button>
        </main>
      </body>
    </html>
  );
}
