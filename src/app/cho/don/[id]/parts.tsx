import { Check } from "lucide-react";
import { dealAct } from "../actions";

/** Dòng "nhãn ... số" trong thẻ tiền, thẻ cân. */
export function Row({ k, v, tone = "", big = false }: { k: React.ReactNode; v: React.ReactNode; tone?: string; big?: boolean }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className={big ? "font-semibold" : "text-stone-700"}>{k}</span>
      <b className={`text-right ${big ? "text-2xl font-extrabold" : ""} ${tone}`}>{v}</b>
    </p>
  );
}

/** Một nút một chạm: gửi ngay, không cần xác nhận thêm. */
export function ActButton({ id, act, cls, children, note }: { id: string; act: string; cls: string; children: React.ReactNode; note?: string }) {
  return (
    <form action={dealAct} className="flex w-full">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="act" value={act} />
      {note && <input type="hidden" name="note" value={note} />}
      <button className={`${cls} w-full`}>{children}</button>
    </form>
  );
}

const STEPS = ["Chốt giá", "Cân hàng", "Trả tiền"];
/** Ba bước của đơn. `at`: bước đang làm (0, 1, 2), 3 là xong hết. */
export function Steps({ at }: { at: number }) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Đơn đang ở bước" data-testid="deal-steps">
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined} className={`flex min-h-11 items-center justify-center gap-1 rounded-2xl px-1 text-center leading-tight font-bold ${i === at ? "bg-brand text-white" : i < at ? "bg-mint text-brand-dark" : "bg-stone-100 text-stone-700"}`}>
          {s} {i < at && <Check aria-label="xong" className="h-5 w-5 shrink-0" />}
        </li>
      ))}
    </ol>
  );
}
