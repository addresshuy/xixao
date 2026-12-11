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
  const chip = (href: string, on: boolean, text: string, key: string) => (
    <Link
      key={key}
      href={href}
      scroll={false}
      className={`shrink-0 rounded-full border-2 px-4 py-2 font-semibold ${
        on ? "border-green-700 bg-green-700 text-white" : "border-stone-200 bg-white"
      }`}
    >
      {text}
    </Link>
  );
  return (
    <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" aria-label="Lọc">
      {chip(basePath, !active, "Tất cả", "all")}
      {options.map((o) => chip(`${basePath}?${param}=${o.value}`, active === o.value, `${o.icon} ${o.label}`, o.value))}
    </nav>
  );
}
