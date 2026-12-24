"use client";

import { Ico } from "@/components/ico";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { removeSubscription, saveSubscription } from "@/app/thong-bao/actions";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function keyBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const HIDE_INSTALL = "xx-an-cai-app";

type State = "loading" | "unsupported" | "ios-install" | "off" | "on" | "denied" | "error";

/** Nút "Bật thông báo" trên điện thoại này. iPhone cần thêm app vào màn hình chính trước. */
export function PushToggle({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const done = (s: State) => !cancelled && setState(s);
    (async () => {
      if (!KEY || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        const ios = /iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
        let hidden = false;
        try {
          hidden = compact && localStorage.getItem(HIDE_INSTALL) === "1";
        } catch {}
        return done(ios && !hidden ? "ios-install" : "unsupported");
      }
      if (Notification.permission === "denied") return done("denied");
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const sub = await reg.pushManager.getSubscription();
      if (sub) await saveSubscription(sub.toJSON()); // đồng bộ lại với tài khoản đang đăng nhập
      done(sub ? "on" : "off");
    })().catch(() => done("error"));
    return () => {
      cancelled = true;
    };
  }, [compact]);

  function hideInstall() {
    try {
      localStorage.setItem(HIDE_INSTALL, "1");
    } catch {}
    setState("unsupported");
  }

  async function turnOn() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY!) });
      const res = await saveSubscription(sub.toJSON());
      setState(res.ok ? "on" : "error");
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removeSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
    setBusy(false);
  }

  if (state === "loading" || state === "unsupported") return null;
  if (compact && state !== "off" && state !== "error" && state !== "ios-install") return null; // trang chủ chỉ nhắc khi chưa bật, chưa cài

  const box = "rounded-2xl p-4 shadow-sm";
  if (state === "ios-install")
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-sky-50 py-2 pr-2 pl-4 text-sky-900" data-testid="ios-install">
        <span className="flex-1 leading-snug font-semibold"><Ico e="📲" /> Cài app lên iPhone, chạm là mở</span>
        <Link href="/cai-app" className="flex min-h-11 shrink-0 items-center rounded-full bg-brand px-4 font-bold text-white">Xem cách</Link>
        {compact && (
          <button type="button" onClick={hideInstall} aria-label="Ẩn lời nhắc cài app" className="flex h-11 w-11 shrink-0 items-center justify-center">
            <X aria-hidden className="h-6 w-6" />
          </button>
        )}
      </div>
    );
  if (state === "denied")
    return (
      <p className={`${box} bg-stone-100 text-stone-700`}>
        <Ico e="🔕" /> Điện thoại đang chặn thông báo của Xì Xào. Vào Cài đặt trình duyệt → Thông báo để mở lại.
      </p>
    );
  if (state === "on")
    return (
      <div className={`${box} flex items-center justify-between gap-2 bg-green-50 text-green-900`}>
        <span className="font-semibold"><Ico e="🔔" /> Đã bật thông báo trên điện thoại này</span>
        <button onClick={turnOff} disabled={busy} className="shrink-0 py-2 text-stone-600 underline">
          Tắt
        </button>
      </div>
    );
  if (compact)
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-amber-50 py-2 pr-2 pl-4 text-amber-950">
        <span className="flex-1 leading-snug font-semibold">
          {state === "error" ? "Chưa bật được thông báo. Thử lại?" : <><Ico e="🔔" /> Bật thông báo để biết ngay khi có tin mới</>}
        </span>
        <button onClick={turnOn} disabled={busy} aria-label="Bật thông báo" className="min-h-11 shrink-0 rounded-full bg-brand px-5 font-bold text-white disabled:opacity-50">
          {busy ? "..." : "Bật"}
        </button>
      </div>
    );
  return (
    <div className={`${box} flex flex-col gap-2 bg-amber-50 text-amber-950`}>
      <p className="font-semibold"><Ico e="🔔" /> Bật thông báo để biết ngay khi có việc mới gần nhà, khi có người hẹn bạn làm, khi có người nhận việc.</p>
      {state === "error" && <p className="text-red-700">Chưa bật được. Bạn thử lại nhé.</p>}
      <button onClick={turnOn} disabled={busy} className="btn-primary">
        {busy ? "Đang bật..." : <><Ico e="🔔" /> Bật thông báo</>}
      </button>
    </div>
  );
}
