import Link from "next/link";

/** Hàng nút chọn nhóm trong một loại hàng: đạm, lân, kali... */
export function GroupChips({ groups, active, href }: { groups: { value: string; label: string; n: number }[]; active: string | null; href: (grp: string | null) => string }) {
  return (
    <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Nhóm hàng">
      {[{ value: null, label: "Mọi nhóm", n: 0 }, ...groups].map((g) => (
        <Link key={g.label} href={href(g.value)} scroll={false} aria-current={active === g.value ? "true" : undefined} className={`chip px-4! whitespace-nowrap ${active === g.value ? "font-bold ring-2 ring-brand ring-inset" : ""}`}>
          {g.label}{g.n > 0 && ` (${g.n})`}
        </Link>
      ))}
    </nav>
  );
}
