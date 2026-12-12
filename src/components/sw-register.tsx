"use client";

import { useEffect } from "react";

/** Đăng ký service worker cho mọi người (trang mất mạng, thông báo đẩy). */
export function SwRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
