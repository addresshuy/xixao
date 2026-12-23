import { Ico } from "@/components/ico";
import { vnd } from "@/lib/prices";

type Day = { day: string; median: number; n: number };

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/**
 * Giá theo ngày cho bà con dễ đọc: 1 câu tóm tắt (lên / xuống bao nhiêu đồng) và danh sách ngày gần nhất,
 * mỗi dòng ghi giá và chênh so với lần báo trước. Không dùng biểu đồ cột (cột cao thấp dễ hiểu lầm mức chênh).
 */
export function PriceDays({ days, title, limit = 7 }: { days: Day[]; title: string; limit?: number }) {
  if (days.length < 2) return null;
  const first = days[0];
  const last = days.at(-1)!;
  const diff = last.median - first.median;
  const pct = first.median ? Math.round((diff / first.median) * 100) : 0;
  const summary =
    Math.abs(pct) < 2
      ? `Giá gần như đứng yên: ${vnd(first.median)} ngày ${ddmm(first.day)}, nay ${vnd(last.median)}.`
      : `Giá ${diff > 0 ? "lên" : "xuống"} ${vnd(Math.abs(diff))} một ký: từ ${vnd(first.median)} ngày ${ddmm(first.day)} ${diff > 0 ? "lên" : "xuống"} ${vnd(last.median)} ngày ${ddmm(last.day)}.`;
  // Mới nhất lên đầu, kèm chênh so với ngày có giá trước đó
  const rows = days
    .map((d, i) => ({ ...d, change: i > 0 ? d.median - days[i - 1].median : null }))
    .reverse()
    .slice(0, limit);

  return (
    <section aria-labelledby="gia-theo-ngay" className="rounded-2xl bg-white p-4 border border-stone-200" data-testid="price-days">
      <h2 id="gia-theo-ngay" className="text-lg font-bold">{title}</h2>
      <p className={`mt-1 text-lg font-semibold ${Math.abs(pct) < 2 ? "text-stone-800" : diff > 0 ? "text-green-800" : "text-red-800"}`}>
        {Math.abs(pct) < 2 ? <><Ico e="➖" /> </> : diff > 0 ? "▲ " : "▼ "}
        {summary}
      </p>
      <ul className="mt-2 divide-y divide-stone-100">
        {rows.map((r) => (
          <li key={r.day} className="flex items-center justify-between gap-2 py-2 text-lg">
            <span className="text-stone-700">Ngày {ddmm(r.day)}</span>
            <span className="flex items-baseline gap-3">
              <b>{vnd(r.median)}</b>
              <span
                className={`w-24 text-right text-base font-semibold ${r.change == null || r.change === 0 ? "text-stone-500" : r.change > 0 ? "text-green-800" : "text-red-800"}`}
              >
                {r.change == null ? "" : r.change === 0 ? "không đổi" : `${r.change > 0 ? "▲" : "▼"} ${vnd(Math.abs(r.change))}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-sm text-stone-600">Giá mỗi ngày là giá ở giữa các tin bà con báo và đơn đã chốt ngày đó.</p>
    </section>
  );
}
