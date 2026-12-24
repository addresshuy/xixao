import Link from "next/link";
import { ExpertBadge } from "@/components/expert-badge";
import { initial } from "@/lib/xom";

const NAM = /^(anh|chú|ông|cậu|dượng)\s/i;
const NU = /^(chị|cô|bà|dì|thím|mợ|má)\s/i;

/**
 * Ảnh đại diện nông dân. Chỉ vẽ bác nam / bác nữ khi chính tên có tiếng xưng (Chú Tư, Cô Bảy);
 * tên không có tiếng xưng thì hiện chữ cái đầu, không đoán.
 */
export function Avatar({ name }: { name: string | null | undefined }) {
  const n = (name ?? "").trim();
  const src = NU.test(n) ? "/nhan-vat/avatar-nu.webp" : NAM.test(n) ? "/nhan-vat/avatar-nam.webp" : null;
  return (
    <span className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-mint bg-mint text-xl font-extrabold text-brand-dark" aria-hidden>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        initial(n || "Bà con")
      )}
    </span>
  );
}

/** Năm ngôi sao tô theo điểm, kèm số: "★★★★☆ 4,5 (2)". Chưa ai chấm thì ghi rõ. */
export function Stars({ avg, count }: { avg: number | string | null | undefined; count: number | null | undefined }) {
  if (!count || avg == null) return <span className="text-stone-600">Chưa có sao</span>;
  const v = Number(avg);
  const text = String(Number(v.toFixed(1))).replace(".", ",");
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="sr-only">{text} trên 5 sao, {count} người chấm</span>
      <span aria-hidden className="relative inline-block leading-none tracking-wide text-stone-300">
        ★★★★★
        <span className="absolute inset-y-0 left-0 overflow-hidden text-amber-500" style={{ width: `${Math.min(100, (v / 5) * 100)}%` }}>★★★★★</span>
      </span>
      <span aria-hidden><b>{text}</b> ({count})</span>
    </span>
  );
}

/** Người đăng tin: ảnh đại diện, tên, huy hiệu, sao. Chạm để xem hồ sơ (trừ tin của chính mình). */
export function AuthorRow({
  id,
  name,
  shownName,
  avg,
  count,
  expert = false,
  meta,
  mine = false,
}: {
  id: string;
  name: string | null | undefined;
  /** Dòng tên hiện ra khi khác tên người đăng, ví dụ "Cô Sáu (Huy đăng giúp)". */
  shownName?: string | null;
  avg: number | string | null | undefined;
  count: number | null | undefined;
  expert?: boolean;
  /** "Xã Tân Phú, 3 cây số" */
  meta?: string | null;
  mine?: boolean;
}) {
  const label = shownName ?? name ?? "Bà con";
  const body = (
    <>
      <Avatar name={label} />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="flex flex-wrap items-center gap-x-2 text-lg leading-tight font-bold">
          {label}
          {expert && <ExpertBadge />}
        </span>
        <span className="flex flex-wrap gap-x-3 text-base text-stone-700">
          <Stars avg={avg} count={count} />
          {meta && <span className="text-stone-600">{meta}</span>}
        </span>
      </span>
    </>
  );
  const cls = "flex items-center gap-3";
  return mine || !name ? (
    <div className={cls} data-testid="author-row">{body}</div>
  ) : (
    <Link href={`/nguoi/${id}`} className={cls} data-testid="author-row">{body}</Link>
  );
}
