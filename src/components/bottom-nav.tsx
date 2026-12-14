"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: React.ReactNode; fab?: boolean; badge?: number; match?: string[]; except?: string[] };

const svg = (d: React.ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden className="h-7 w-7 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
    {d}
  </svg>
);
const ICONS = {
  home: svg(<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />),
  field: svg(<path d="M4 20c4-1 6-5 8-10M12 10c2 5 4 9 8 10M12 10V3M8 6l4 4 4-4" />),
  plus: svg(<path d="M12 5v14M5 12h14" />),
  people: svg(
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 11a3 3 0 1 0 0-6M17 14c2.5.5 4 2.5 4 6" />
    </>,
  ),
  me: svg(
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
    </>,
  ),
  search: svg(
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>,
  ),
  check: svg(<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />),
  basket: svg(<path d="M3 10h18l-2 10H5zM8 10l4-6 4 6M9 14v3M15 14v3" />),
  box: svg(<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" />),
  chat: svg(<path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5" />),
  bell: svg(<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0" />),
};

/** Menu dưới cùng, cố định. Chủ ruộng: 5 mục, Đăng việc ở giữa. Thương lái: 5 mục, Cần mua ở giữa. Người làm / đội máy: 5 mục (có Bảng tin xóm). */
export function BottomNav({ role, unread = 0, waiting = 0 }: { role: string | null; unread?: number; waiting?: number }) {
  const path = usePathname();
  const items: Item[] =
    role === "buyer"
      ? [
          { href: "/cho", label: "Chợ", icon: ICONS.basket, except: ["/cho/cua-toi", "/cho/can-mua/moi"], match: ["/gia"] },
          { href: "/cho/cua-toi", label: "Đơn", icon: ICONS.box, badge: waiting },
          { href: "/cho/can-mua/moi", label: "Cần mua", icon: ICONS.plus, fab: true },
          { href: "/thong-bao", label: "Thông báo", icon: ICONS.bell, badge: unread },
          { href: "/ho-so", label: "Tôi", icon: ICONS.me, match: ["/quan-tri"] },
        ]
      : role === "farmer"
      ? [
          { href: "/trang-chu", label: "Trang chủ", icon: ICONS.home, badge: waiting, match: ["/viec-cua-toi", "/viec", "/bang-tin", "/gia"] },
          { href: "/ruong-cua-toi", label: "Ruộng", icon: ICONS.field, match: ["/so-tay", "/hoi-ai"] },
          { href: "/dang-viec", label: "Đăng việc", icon: ICONS.plus, fab: true },
          { href: "/nguoi-lam", label: "Người làm", icon: ICONS.people, match: ["/doi-dich-vu"] },
          { href: "/ho-so", label: "Tôi", icon: ICONS.me, badge: unread, match: ["/thong-bao", "/quan-tri"] },
        ]
      : [
          { href: "/trang-chu", label: "Tìm việc", icon: ICONS.search, match: ["/viec"] },
          { href: "/viec-toi-nhan", label: "Việc đã nhận", icon: ICONS.check },
          { href: "/bang-tin", label: "Bảng tin", icon: ICONS.chat },
          { href: "/thong-bao", label: "Thông báo", icon: ICONS.bell, badge: unread },
          { href: "/ho-so", label: "Tôi", icon: ICONS.me, match: ["/so-tay", "/hoi-ai", "/quan-tri"] },
        ];
  const isOn = (it: Item) =>
    !(it.except ?? []).some((m) => path === m || path.startsWith(m + "/")) &&
    (path === it.href || path.startsWith(it.href + "/") || (it.match ?? []).some((m) => path === m || path.startsWith(m + "/")));

  return (
    <nav aria-label="Menu chính" className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-md items-end justify-around px-1 pt-1.5 pb-2">
        {items.map((it) => {
          const on = isOn(it);
          return (
            <li key={it.href} className="flex-1">
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`relative flex min-h-13 flex-col items-center justify-end gap-0.5 text-center text-sm leading-tight font-semibold ${
                  on || it.fab ? "text-brand" : "text-stone-500"
                }`}
              >
                {it.fab ? (
                  <span className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-brand text-white shadow-lg shadow-green-900/30">
                    {it.icon}
                  </span>
                ) : (
                  it.icon
                )}
                {it.label}
                {!!it.badge && (
                  <span className="absolute top-0 left-1/2 ml-2 min-w-5 rounded-full border-2 border-white bg-red-600 px-1 text-xs font-bold text-white">
                    {it.badge > 9 ? "9+" : it.badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
