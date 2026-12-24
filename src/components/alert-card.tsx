import { Ico } from "@/components/ico";
import Link from "next/link";
import { ALERT_CONFIRMS, alertKind, alertTitle, fmtMeasure, isDoubtful, type Alert } from "@/lib/alerts";
import { findCrop } from "@/lib/crops";
import { timeAgo } from "@/lib/feed";
import { findPest } from "@/lib/pests";
import { priceCrop, vnd } from "@/lib/prices";

/** Dòng tóm tắt: độ mặn, sâu gì trên cây gì, giá bao nhiêu. */
export function alertFacts(a: Pick<Alert, "kind" | "trend" | "measure" | "crop" | "pest_key" | "price">) {
  const out: string[] = [];
  if (a.kind === "nuoc") out.push(alertTitle(a));
  if (a.measure != null) out.push(`Đo được ${fmtMeasure(a.measure)}`);
  if (a.kind === "sau" && a.crop) {
    const c = findCrop(a.crop);
    const p = a.pest_key ? findPest(a.crop, a.pest_key) : null;
    out.push([p?.name, c ? `trên ${c.label.toLowerCase()}` : null].filter(Boolean).join(" "));
  }
  if (a.kind === "gia" && a.crop) {
    const c = priceCrop(a.crop);
    out.push(`${c?.label ?? a.crop}${a.price ? `: ${vnd(a.price)} một ký` : ""}`);
  }
  return out.filter(Boolean).join(", ");
}

export function AlertStatus({ a }: { a: Pick<Alert, "status" | "yes_count" | "no_count"> }) {
  if (a.status === "confirmed")
    return <span className="rounded-full bg-green-100 px-3 py-0.5 text-sm font-bold text-green-800"><Ico e="✅" /> {a.yes_count} nhà cùng báo</span>;
  if (isDoubtful(a)) return <span className="rounded-full bg-stone-200 px-3 py-0.5 text-sm font-bold text-stone-700">Nhiều nhà báo không thấy</span>;
  return (
    <span className="rounded-full bg-amber-100 px-3 py-0.5 text-sm font-bold text-amber-900">
      Mới {Math.min(a.yes_count, ALERT_CONFIRMS)} nhà báo
    </span>
  );
}

/** Thẻ tin báo nhanh trong danh sách và trang chủ. */
export function AlertCard({ a, author, compact = false }: { a: Alert; author?: string | null; compact?: boolean }) {
  const k = alertKind(a.kind)!;
  const facts = alertFacts(a);
  return (
    <Link
      href={`/bao-nhanh/${a.id}`}
      data-testid="alert-card"
      className={`flex flex-col gap-2 rounded-3xl border p-4 ${a.status === "confirmed" ? "border-red-200 bg-white" : "border-amber-200 bg-amber-50/50"} ${isDoubtful(a) ? "opacity-60" : ""}`}
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-0.5 text-sm font-bold ${k.tone}`}><Ico e={k.icon} /> {k.label}</span>
        <AlertStatus a={a} />
      </span>
      {facts && <b className="text-lg leading-tight">{facts}</b>}
      {a.body && <span className={`${facts ? "" : "text-lg font-bold"} leading-snug ${compact ? "line-clamp-2" : ""}`}>{a.body}</span>}
      <span className="text-sm text-stone-600">
        {[author, a.commune, timeAgo(a.created_at)].filter(Boolean).join(", ")}
      </span>
    </Link>
  );
}
