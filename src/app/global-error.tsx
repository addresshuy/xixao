"use client";

import { useEffect } from "react";
import { isStaleApp } from "@/lib/form-errors";
import { logAppError } from "@/lib/log-error";

/** Lỗi cả khung app (hiếm): trang riêng, tự có html/body và kiểu chữ. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    logAppError(error);
  }, [error]);
  const stale = isStaleApp(error);
  return (
    <html lang="vi">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fff", color: "#1c1917" }}>
        <title>Xì Xào: có trục trặc</title>
        <main style={{ maxWidth: 420, margin: "0 auto", padding: "64px 20px", textAlign: "center", fontSize: 18 }}>
          <div style={{ fontSize: 56 }} aria-hidden>
            🌧️
          </div>
          <h1 style={{ color: "#007e2f" }}>{stale ? "App vừa có bản mới" : "App đang bị lỗi"}</h1>
          <p>{stale ? "Bạn tải lại trang là dùng tiếp được." : "Lỗi do app, không phải do bạn. Bạn bấm Thử lại nhé."}</p>
          <button
            onClick={() => (stale ? location.reload() : retry())}
            style={{ background: "#007e2f", color: "#fff", border: 0, borderRadius: 999, padding: "14px 28px", fontSize: 18, fontWeight: 700 }}
          >
            {stale ? "Tải lại trang" : "Thử lại"}
          </button>
        </main>
      </body>
    </html>
  );
}
