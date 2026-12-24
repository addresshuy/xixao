"use client";

import { useEffect, useSyncExternalStore } from "react";
import { BottomNav } from "./bottom-nav";

type NavProps = { role: string; unread: number; waiting: number; deals: number };

const KEY = "xx-menu";
const noop = () => () => {};
let last: NavProps | null | undefined;

function readLast(): NavProps | null {
  if (last !== undefined) return last;
  last = null;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // Lần mở app mới chỉ lấy lại vai trò; số chấm đỏ cũ có thể đã sai
    if (typeof v?.role === "string") last = { role: v.role, unread: 0, waiting: 0, deals: 0 };
  } catch {}
  return last;
}

/** Menu dưới đã có số liệu; nhớ lại để trang sau hiện ngay. */
export function RememberNav(p: NavProps) {
  const { role, unread, waiting, deals } = p;
  useEffect(() => {
    last = { role, unread, waiting, deals };
    try {
      localStorage.setItem(KEY, JSON.stringify({ role }));
    } catch {}
  }, [role, unread, waiting, deals]);
  return <BottomNav {...p} />;
}

/** Trong lúc chờ số liệu: hiện menu của lần trước, để menu không chớp mất mỗi lần chuyển trang. */
export function LastNav() {
  const p = useSyncExternalStore(noop, readLast, () => null);
  if (!p) return <div aria-hidden className="fixed inset-x-0 bottom-0 z-30 h-18 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]" />;
  return <BottomNav {...p} />;
}
