import Link from "next/link";
import { formatDateVN } from "@/lib/constants";
import { formatMoneyShort } from "@/lib/money";
import { findPest } from "@/lib/pests";
import { numVN, safeFrom, type InputLog } from "@/lib/thuoc";
import { deleteInput, toggleInputPublic } from "../../thuoc/actions";

/** Nhật ký thuốc, phân của thửa: ngày hết cách ly, từng lần phun / bón, bật tắt cho người mua thấy. */
export function InputLogCard({ plotId, crop, logs, harvest, justSaved }: { plotId: string; crop: string; logs: InputLog[]; harvest: string; justSaved: boolean }) {
  const safe = safeFrom(logs);
  return (
    <div className="flex flex-col gap-3" data-testid="input-log">
      {justSaved && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">✅ Đã ghi vào nhật ký thửa.</p>}
      {safe ? (
        <p className={`rounded-2xl p-4 text-lg ${safe <= harvest ? "bg-green-50 text-green-950" : "bg-red-50 text-red-950"}`} data-testid="safe-from">
          <b>Thu hoạch an toàn từ {formatDateVN(safe)}</b>
          <span className="block">{safe <= harvest ? `Dự kiến thu ${formatDateVN(harvest)}: đã qua đủ ngày cách ly.` : `Dự kiến thu ${formatDateVN(harvest)}: chưa đủ ngày cách ly, nên lùi ngày thu.`}</span>
        </p>
      ) : (
        <p className="rounded-2xl bg-white p-4 text-stone-700">Chưa ghi lần phun thuốc nào cho thửa này.</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/thuoc/ghi?loai=thuoc&thua=${plotId}`} className="btn-soft">💧 Ghi phun</Link>
        <Link href={`/thuoc/ghi?loai=phan&thua=${plotId}`} className="btn-soft">🧪 Ghi bón</Link>
      </div>
      {logs.map((l) => (
        <div key={l.id} className="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0">
              <b className="block text-lg leading-tight">{l.kind === "thuoc" ? "💧" : "🧪"} {l.item_label}</b>
              <span className="text-stone-600">
                {formatDateVN(l.used_on)} · {numVN(Number(l.qty))} {l.unit}
                {l.pest_key ? ` · ${findPest(crop, l.pest_key)?.name ?? ""}` : ""}
                {l.kind === "thuoc" ? ` · cách ly ${l.phi_days} ngày` : ""}
                {l.cost ? ` · ${formatMoneyShort(l.cost)}` : ""}
              </span>
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <form action={toggleInputPublic}>
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="on" value={l.public ? "0" : "1"} />
              <button className="min-h-11 text-left font-semibold text-green-800 underline">{l.public ? "👀 Người mua thấy · tắt" : "🙈 Đang ẩn · cho thấy"}</button>
            </form>
            <form action={deleteInput}>
              <input type="hidden" name="id" value={l.id} />
              <button className="min-h-11 px-2 text-red-700 underline" aria-label={`Xoá ${l.item_label} ngày ${formatDateVN(l.used_on)}`}>Xoá</button>
            </form>
          </div>
        </div>
      ))}
      <Link href={`/thuoc?cay=${crop}`} className="block py-2 text-center text-green-800 underline">💊 Xem thuốc, phân, giá cho cây này</Link>
    </div>
  );
}
