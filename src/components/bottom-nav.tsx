"use client";

import { CalendarDays, CircleUserRound, Newspaper, Package, Plus, Search, ShoppingBasket, Sprout, Store, Truck, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: LucideIcon; add?: boolean; badge?: number; match?: string[]; except?: string[] };

/** Menu dưới cùng, cố định, 5 mục: Tin xóm (bảng tin chung), phần riêng theo vai trò, Đăng, Chợ / Đơn / Lịch làm, Tôi. */
export function BottomNav({ role, unread = 0, waiting = 0, deals = 0 }: { role: string | null; unread?: number; waiting?: number; deals?: number }) {
  const path = usePathname();
  const home: Item = {
    href: "/trang-chu",
    label: "Tin xóm",
    icon: Newspaper,
    match: ["/bang-tin", "/gia", "/viec", "/so-tay", "/bao-nhanh"],
    except: ["/bang-tin/dang", "/gia/bao", "/bao-nhanh/moi", "/viec-cua-toi"],
  };
  const post: Item = { href: "/dang", label: "Đăng", icon: Plus, add: true, match: ["/dang-viec", "/bang-tin/dang", "/cho/ban", "/cho/can-mua/moi", "/gia/bao", "/bao-nhanh/moi"] };
  const me: Item = { href: "/ho-so", label: "Tôi", icon: CircleUserRound, badge: unread, match: ["/thong-bao", "/quan-tri", "/ap", "/van-cong", "/nha-minh", "/cuoc-goi"] };
  const items: Item[] =
    role === "buyer"
      ? [
          home,
          { href: "/thu-mua", label: "Quầy", icon: Store, match: ["/cho"], except: ["/cho/cua-toi", "/cho/can-mua/moi", "/cho/don", "/cho/chot"] },
          post,
          { href: "/cho/cua-toi", label: "Đơn mua", icon: Package, badge: deals, match: ["/cua-toi", "/thu-chi", "/cho/don", "/cho/chot", "/giao-hang"] },
          me,
        ]
      : role === "farmer"
      ? [
          home,
          { href: "/cua-toi", label: "Ruộng", icon: Sprout, badge: waiting, match: ["/ruong-cua-toi", "/viec-cua-toi", "/nguoi-lam", "/doi-dich-vu", "/hoi-ai", "/thu-chi"] },
          post,
          { href: "/cho", label: "Chợ", icon: ShoppingBasket, badge: deals, except: ["/cho/ban"] },
          me,
        ]
      : role === "dealer"
      ? [
          home,
          { href: "/cua-hang", label: "Cửa hàng", icon: Store, except: ["/cua-hang/them", "/cua-hang/bang-hang"] },
          { ...post, match: [...post.match!, "/cua-hang/them", "/cua-hang/bang-hang"] },
          { href: "/khach-hoi", label: "Khách hỏi", icon: Users },
          { ...me, match: [...me.match!, "/cho"] },
        ]
      : role === "hauler"
      ? [
          home,
          { href: "/xe-cho", label: "Chuyến", icon: Truck, match: ["/cua-toi"], except: ["/xe-cho/xe-cua-toi", "/xe-cho/dang"] },
          post,
          { href: "/lich-cho", label: "Lịch chở", icon: CalendarDays, badge: deals, match: ["/giao-hang"], except: ["/lich-cho/thu-chi"] },
          { ...me, match: [...me.match!, "/lich-cho/thu-chi", "/thu-chi", "/xe-cho/xe-cua-toi"] },
        ]
      : [
          home,
          { href: "/cua-toi", label: "Việc", icon: Search, match: ["/thu-chi"] },
          post,
          { href: "/lich-lam", label: "Lịch làm", icon: CalendarDays, badge: waiting, match: ["/giao-hang"] },
          me,
        ];
  const isOn = (it: Item) =>
    !(it.except ?? []).some((m) => path === m || path.startsWith(m + "/")) &&
    (path === it.href || path.startsWith(it.href + "/") || (it.match ?? []).some((m) => path === m || path.startsWith(m + "/")));

  return (
    <nav aria-label="Menu chính" className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md px-1 pt-1.5 pb-1.5">
        {items.map((it) => {
          const on = isOn(it);
          const Icon = it.icon;
          return (
            <li key={it.href} className="min-w-0 flex-1">
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-14 flex-col rounded-xl active:bg-mint items-center justify-center gap-0.5 text-center text-sm leading-tight whitespace-nowrap ${
                  on ? "font-bold text-brand" : it.add ? "font-semibold text-brand" : "font-semibold text-stone-600"
                }`}
              >
                <span className={`relative flex h-8 w-12 items-center justify-center rounded-xl ${it.add ? "bg-brand text-white" : on ? "bg-mint" : ""}`}>
                  <Icon aria-hidden className="h-7 w-7" strokeWidth={it.add ? 2.8 : 2} />
                  {!!it.badge && (
                    <span className="absolute -top-1.5 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-red-700 px-1 text-xs leading-none font-bold text-white">
                      {it.badge > 9 ? "9+" : it.badge}
                    </span>
                  )}
                </span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
