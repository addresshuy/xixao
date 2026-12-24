"use client";

import { Ico } from "@/components/ico";
import { House, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { isStaleApp } from "@/lib/form-errors";
import { logAppError } from "@/lib/log-error";

/** Lỗi trong một trang: nói rõ chuyện gì, cho thử lại, ghi lỗi để quản trị viên xem. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    logAppError(error);
  }, [error]);
  const stale = isStaleApp(error);
  const offline = !stale && typeof navigator !== "undefined" && !navigator.onLine;
  const v = stale
    ? { icon: "🔄", title: "App vừa có bản mới", text: "Trang bạn đang mở là bản cũ nên bấm không được. Bạn tải lại trang là dùng tiếp được.", note: "Nếu bạn vừa bấm Lưu thì chưa lưu được, tải lại rồi nhập lại giúp nhé.", button: "Tải lại trang" }
    : offline
      ? { icon: "📶", title: "Mất mạng rồi", text: "Bạn coi lại sóng điện thoại hoặc wifi rồi bấm Thử lại nhé.", note: "Nếu bạn vừa bấm Lưu thì có thể chưa lưu được.", button: "Thử lại" }
      : { icon: "🌧", title: "Trang này đang bị lỗi", text: "Lỗi do app, không phải do bạn. Bạn bấm Thử lại nhé.", note: "Nếu bạn vừa bấm Lưu thì coi lại xem đã lưu chưa. Lỗi này được báo cho người quản lý app.", button: "Thử lại" };
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center" role="alert" data-testid="error-page">
      <span className="text-6xl text-brand" aria-hidden>
        {stale ? <RefreshCw className="h-16 w-16" /> : <Ico e={v.icon} />}
      </span>
      <h1 className="text-2xl font-extrabold text-brand">{v.title}</h1>
      <p className="text-lg text-stone-700">{v.text}</p>
      <p className="w-full rounded-2xl bg-amber-50 p-4 text-amber-900">{v.note}</p>
      {/* Bản cũ thì phải tải lại cả trang, thử lại tại chỗ vẫn lỗi */}
      <button onClick={() => (stale ? location.reload() : retry())} className="btn-primary w-full">
        {v.button}
      </button>
      <Link href="/trang-chu" className="btn-soft w-full">
        <House aria-hidden className="h-6 w-6" /> Về Tin xóm
      </Link>
    </div>
  );
}
