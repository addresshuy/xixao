"use client";

import { Ico } from "@/components/ico";
import Link from "next/link";
import { useEffect } from "react";
import { logAppError } from "@/lib/log-error";

/** Lỗi trong một trang: báo nhẹ nhàng, cho thử lại, ghi lỗi để quản trị viên xem. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    logAppError(error);
  }, [error]);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <span className="text-6xl" aria-hidden>
        {offline ? <Ico e="📶" /> : <Ico e="🌧" />}
      </span>
      <h1 className="text-2xl font-extrabold text-brand">{offline ? "Mất mạng rồi" : "Có trục trặc nhỏ"}</h1>
      <p className="text-lg text-stone-700">
        {offline ? "Bạn kiểm tra sóng điện thoại rồi bấm Thử lại nhé." : "Trang này chưa mở được. Bạn bấm Thử lại, nếu vẫn lỗi thì quay về trang chủ."}
      </p>
      <button onClick={() => retry()} className="btn-primary">
        Thử lại
      </button>
      <Link href="/trang-chu" className="py-2 text-brand underline">
        Về trang chủ
      </Link>
    </div>
  );
}
