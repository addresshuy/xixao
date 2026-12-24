"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { STALE_EVENT } from "@/lib/form-errors";

/**
 * Bảng hiện khi trang đang mở là bản cũ. Có nút tải lại, vì app cài trên màn hình chính không có nút tải lại của trình duyệt.
 * Dùng <dialog> để nằm trên cả các bảng trượt đang mở.
 */
export function StaleNotice() {
  const ref = useRef<HTMLDialogElement>(null);
  const [backTo, setBackTo] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      setBackTo((e as CustomEvent<string | null>).detail);
      if (!ref.current?.open) ref.current?.showModal();
    };
    addEventListener(STALE_EVENT, on);
    return () => removeEventListener(STALE_EVENT, on);
  }, []);
  return (
    <dialog ref={ref} aria-label="App vừa có bản mới" className="m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-3xl bg-white p-5 text-center backdrop:bg-black/50" data-testid="stale-notice">
      <RefreshCw aria-hidden className="mx-auto h-12 w-12 text-brand" />
      <h2 className="mt-3 text-2xl font-extrabold">App vừa có bản mới</h2>
      <p className="mt-2 text-lg text-stone-700">
        {backTo ? "Bạn tải lại trang rồi bấm Lưu lần nữa. Chữ bạn vừa gõ vẫn còn." : "Những gì bạn vừa nhập chưa được lưu. Bạn tải lại trang rồi nhập lại giúp nhé."}
      </p>
      <button type="button" className="btn-primary mt-4 w-full" onClick={() => (backTo ? location.replace(backTo) : location.reload())}>
        Tải lại trang
      </button>
      <button type="button" className="mt-2 min-h-12 w-full text-stone-700 underline" onClick={() => ref.current?.close()}>
        Để sau
      </button>
    </dialog>
  );
}
