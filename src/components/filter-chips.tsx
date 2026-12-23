import { Ico } from "@/components/ico";
import Link from "next/link";

/** Hàng nút lọc cuộn ngang, dùng query string (?{param}=value). */
export function FilterChips({
  basePath,
  param,
  active,
  options,
}: {
  basePath: string;
  param: string;
  active: string | null;
  options: readonly { value: string; icon: string; label: string }[];
}) {
  const chip = (href: string, on: boolean, icon: string, text: string, key: string) => (
    <Link key={key} href={href} scroll={false} aria-current={on ? "true" : undefined} className={`chip ${on ? "bg-brand! text-white!" : ""}`}>
      <span className="chip-icon" aria-hidden>
        <Ico e={icon} />
      </span>
      <span className="whitespace-nowrap">{text}</span>
    </Link>
  );
  return (
    <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Lọc">
      {chip(basePath, !active, "✨", "Tất cả", "all")}
      {options.map((o) => chip(`${basePath}?${param}=${o.value}`, active === o.value, o.icon, o.label.replace(/ \(.*\)$/, ""), o.value))}
    </nav>
  );
}
