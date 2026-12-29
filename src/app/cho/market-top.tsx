import { Ico } from "@/components/ico";
import Link from "next/link";

/** Đầu trang chợ: tiêu đề, 3 tab (nông sản đang bán, nơi thu mua, vật tư của đại lý), nút đăng tin. */
export function MarketTop({ role, tab }: { role: string; tab: "ban" | "mua" | "vattu" }) {
  const tabCls = (on: boolean) =>
    `flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full leading-tight font-bold ${on ? "bg-brand text-white" : "text-brand-dark"}`;

  return (
    <>
      <header className="flex items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold text-brand">{tab === "vattu" ? "Vật tư nhà nông" : tab === "mua" ? "Nơi thu mua" : role === "buyer" && tab === "ban" ? "Tìm hàng" : "Chợ nông sản"}</h1>
        {(role === "farmer" || role === "buyer") && tab !== "vattu" && (
          <Link href="/cho/cua-toi" className="shrink-0 rounded-full bg-mint px-4 py-2 font-semibold text-brand-dark">
            <Ico e="📦" /> Đơn của tôi
          </Link>
        )}
      </header>

      <nav className="flex gap-1 rounded-full bg-mint p-1" aria-label="Xem">
        <Link href="/cho" className={tabCls(tab === "ban")} aria-current={tab === "ban" ? "page" : undefined}>
          Nông sản
        </Link>
        <Link href="/cho/thu-mua" className={tabCls(tab === "mua")} aria-current={tab === "mua" ? "page" : undefined}>
          Nơi thu mua
        </Link>
        <Link href="/cho/vat-tu" className={tabCls(tab === "vattu")} aria-current={tab === "vattu" ? "page" : undefined}>
          Vật tư
        </Link>
      </nav>

      {role === "farmer" && tab === "ban" && (
        <Link href="/cho/ban" className="btn-primary">
          <Ico e="🧺" /> Đăng bán nông sản
        </Link>
      )}
      {role === "buyer" && tab === "ban" && (
        <Link href="/cho/can-mua/moi" className="btn-primary">
          <Ico e="🛻" /> Thêm loại cần mua
        </Link>
      )}
    </>
  );
}
