import { Ico } from "@/components/ico";
import Link from "next/link";
import { formatDateVN } from "@/lib/constants";
import { findPest } from "@/lib/pests";
import { numVN, safeFrom } from "@/lib/thuoc";

type Diary = {
  start_date: string;
  harvest_date: string;
  logs: { kind: "thuoc" | "phan"; item: string; item_label: string; pest_key: string | null; qty: number; unit: string; phi_days: number; used_on: string }[];
};

/** Nhật ký thuốc, phân của thửa gắn với tin bán (chủ ruộng cho thấy): người mua biết đã dùng gì và đã qua ngày cách ly chưa. */
export function FarmDiary({ diary, crop, readyFrom, mine, plotId }: { diary: Diary | null; crop: string; readyFrom: string; mine: boolean; plotId: string | null }) {
  if (!diary) return null;
  if (!diary.logs.length)
    return mine && plotId ? (
      <Link href={`/ruong-cua-toi/${plotId}?mo=nhat-ky`} className="flex items-center gap-3 rounded-2xl bg-sky-50 p-4" data-testid="diary-empty">
        <span className="text-3xl" aria-hidden><Ico e="📝" /></span>
        <span>
          <b className="block text-lg">Ghi lần phun, bón để người mua tin hơn</b>
          <span className="text-stone-700">Người mua sẽ thấy thuốc đã dùng và đã qua ngày ngưng thuốc chưa.</span>
        </span>
      </Link>
    ) : null;
  const safe = safeFrom(diary.logs);
  const ok = !safe || safe <= readyFrom;
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-stone-200" data-testid="farm-diary">
      <h2 className="text-xl font-bold"><Ico e="📝" /> Nhật ký thuốc, phân</h2>
      {safe && (
        <p className={`text-lg font-bold ${ok ? "text-green-800" : "text-red-800"}`} data-testid="diary-phi">
          {ok ? <><Ico e="✅" /> Đã ngưng thuốc đủ ngày khi bán (an toàn từ {formatDateVN(safe)})</> : <><Ico e="⚠" /> An toàn từ {formatDateVN(safe)}, sau ngày bán. Hỏi lại chủ ruộng.</>}
        </p>
      )}
      <ol className="flex flex-col gap-2 border-l-2 border-stone-200 pl-3">
        <li className="flex gap-3"><b className="w-14 shrink-0">{diary.start_date.slice(8, 10)}/{diary.start_date.slice(5, 7)}</b><span><Ico e="🌱" /> Xuống giống</span></li>
        {diary.logs.map((l, i) => (
          <li key={i} className="flex gap-3">
            <b className="w-14 shrink-0">{l.used_on.slice(8, 10)}/{l.used_on.slice(5, 7)}</b>
            <span>
              {l.kind === "thuoc" ? <><Ico e="💧" /> Phun</> : <><Ico e="🧪" /> Bón</>} {l.item_label},
              <span className="text-stone-600">
                {" "}{numVN(Number(l.qty))} {l.unit}
                {l.pest_key ? `, trị ${findPest(crop, l.pest_key)?.name.toLowerCase() ?? ""}` : ""}
                {l.kind === "thuoc" ? `, ngưng ${l.phi_days} ngày` : ""}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-stone-600">Chủ ruộng tự ghi trên app. Có thể hỏi thêm khi gọi điện.</p>
    </section>
  );
}
