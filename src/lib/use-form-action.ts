"use client";

import { useActionState } from "react";
import { isNetworkError, isStaleApp, NETWORK_TEXT, STALE_EVENT, STALE_TEXT } from "./form-errors";

/**
 * Như useActionState, nhưng rớt mạng hay app vừa lên bản mới thì báo ngay trong form,
 * không nhảy qua trang lỗi. Lỗi khác vẫn ném ra như thường.
 * onStale: giữ lại chữ đang gõ rồi trả về địa chỉ để mở lại đúng form sau khi tải lại trang.
 */
export function useFormAction<S>(action: (prev: Awaited<S>, fd: FormData) => S | Promise<S>, initial: Awaited<S>, onStale?: (fd: FormData) => string) {
  return useActionState<S, FormData>(async (prev, fd) => {
    try {
      return await action(prev, fd);
    } catch (e) {
      const stale = isStaleApp(e);
      if (!stale && !isNetworkError(e)) throw e;
      if (stale) {
        dispatchEvent(new CustomEvent<string | null>(STALE_EVENT, { detail: onStale?.(fd) ?? null }));
      }
      const text = stale ? STALE_TEXT : NETWORK_TEXT;
      // Các form dùng một trong hai kiểu trả lời: { error } hoặc { msg, ok }
      return { error: text, msg: text, ok: false } as unknown as Awaited<S>;
    }
  }, initial);
}
