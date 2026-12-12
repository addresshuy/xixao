"use client";

import { createClient } from "@/lib/supabase/client";

/** Ghi lỗi app vào bảng app_errors (quản trị viên xem ở Trang quản trị). Không bao giờ ném lỗi. */
export function logAppError(error: unknown) {
  try {
    const e = error instanceof Error ? error : new Error(String(error));
    void createClient()
      .rpc("log_app_error", {
        p_path: location.pathname,
        p_message: e.message,
        p_digest: (e as Error & { digest?: string }).digest ?? null,
        p_ua: navigator.userAgent,
      })
      .then(
        () => {},
        () => {},
      );
  } catch {
    // bỏ qua
  }
}
