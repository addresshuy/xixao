import { Ico } from "@/components/ico";
import Link from "next/link";
import { CropThumb } from "@/components/crop-thumb";
import { CROPS } from "@/lib/crops";

const TABS = [
  { key: "sau", label: "Sâu bệnh", href: (c: string) => `/thuoc?cay=${c}` },
  { key: "phan", label: "Phân bón", href: (c: string) => `/thuoc/phan?cay=${c}` },
  { key: "gia", label: "Giá thuốc", href: (c: string) => `/thuoc/gia?cay=${c}` },
] as const;

/** Đầu trang Thuốc & phân: tiêu đề, 3 thẻ, hàng chọn cây (thẻ Giá thuốc không cần chọn cây). */
export function ThuocTop({ tab, crop, title, chips = true }: { tab: (typeof TABS)[number]["key"]; crop: string; title: string; chips?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Link href="/so-tay" className="back"><Ico e="←" /> Sổ tay nhà nông</Link>
        <h1 className="mt-1 text-3xl font-bold text-brand">{title}</h1>
      </div>
      <nav className="-mx-5 grid grid-cols-3 border-b border-stone-200" aria-label="Thuốc và phân">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.href(crop)}
            aria-current={t.key === tab ? "page" : undefined}
            className="flex min-h-12 items-center justify-center border-b-4 border-transparent text-lg font-semibold text-stone-600 aria-[current=page]:border-brand aria-[current=page]:font-bold aria-[current=page]:text-brand"
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <Link href={`/thuoc/kiem-tra${tab === "phan" ? "?loai=phan" : ""}`} className="btn-soft w-full" data-testid="check-entry">
        <Ico e="🛡" /> Kiểm tra trước khi mua
      </Link>
      {chips && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {CROPS.map((c) => (
            <Link
              key={c.value}
              href={tab === "phan" ? `/thuoc/phan?cay=${c.value}` : `/thuoc?cay=${c.value}`}
              aria-current={c.value === crop ? "true" : undefined}
              className="chip border-2 border-transparent bg-white aria-[current=true]:border-brand aria-[current=true]:bg-mint"
            >
              <span className="chip-icon">
                <CropThumb k={c.value} icon={c.icon} size="h-8 w-8" text="text-xl" />
              </span>
              {c.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Cây đang xem: theo ?cay=, không có thì cây của thửa đang trồng đầu tiên, không nữa thì lúa. */
export function pickCrop(param: string | undefined, plots: { crop: string }[] | null) {
  if (param && CROPS.some((c) => c.value === param)) return param;
  return plots?.find((p) => CROPS.some((c) => c.value === p.crop))?.crop ?? "lua";
}
