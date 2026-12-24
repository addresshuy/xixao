"use client";

import { Ico } from "@/components/ico";
import { CropThumb } from "@/components/crop-thumb";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { norm } from "@/lib/pests";
import { sameName, vnd } from "@/lib/prices";
import { reportPrice, type ReportState } from "../actions";

export type PriceItem = {
  value: string;
  icon: string;
  label: string;
  /** Khoảng giá 7 ngày qua quanh đây, để nhắc khi gõ giá. */
  ref: string | null;
  /** Giá hôm nay (24 giờ qua), không có thì giá 7 ngày. */
  price: number | null;
  today: boolean;
  /** Tăng / giảm so với hôm qua. */
  dir: "up" | "down" | "flat" | null;
  pct: number;
  aka?: string[];
};

const TREND = {
  up: { cls: "bg-green-100 text-green-800", text: (p: number) => `▲ ${p}%` },
  down: { cls: "bg-red-100 text-red-800", text: (p: number) => `▼ ${-p}%` },
  flat: { cls: "bg-stone-100 text-stone-700", text: () => "Đứng giá" },
} as const;

function Tile({ c, on, pick }: { c: PriceItem; on: boolean; pick: () => void }) {
  const t = c.dir ? TREND[c.dir] : null;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={pick}
      data-testid={`crop-${c.value}`}
      className="flex min-h-28 flex-col items-center justify-center gap-0.5 rounded-2xl border border-stone-200 bg-white p-2 text-center aria-pressed:border-brand aria-pressed:bg-mint"
    >
      <CropThumb k={c.value} icon={c.icon} size="h-12 w-12" />
      <span className="font-semibold leading-tight">{c.label}</span>
      {c.price != null ? (
        <span className="text-sm font-bold text-brand-dark">{vnd(c.price)}</span>
      ) : (
        <span className="text-sm text-stone-500">Chưa có giá</span>
      )}
      {t && <span className={`rounded-full px-2 text-sm font-bold ${t.cls}`}>{t.text(c.pct)}</span>}
    </button>
  );
}

/** Báo giá: 6 loại thông dụng (có giá tăng/giảm so với hôm qua), tìm loại khác hoặc thêm loại mới, gõ giá, giống nếu muốn. */
export function ReportForm({
  top,
  others,
  preset,
  lastVariety,
}: {
  top: PriceItem[];
  others: PriceItem[];
  preset: string | null;
  lastVariety: Record<string, string>;
}) {
  const [crop, setCrop] = useState<string | null>(preset);
  const [newName, setNewName] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [state, action, pending] = useFormAction<ReportState>(reportPrice, null);
  const all = [...top, ...others];
  const cur = all.find((c) => c.value === crop);
  const extra = cur && !top.includes(cur) ? cur : null;

  // So không dấu, bỏ khoảng trắng: "sapo" tìm ra "Sa pô"
  const flat = (s: string) => norm(s).replace(/[^a-z0-9]/g, "");
  const nq = flat(q);
  const found = all
    .filter((c) => !nq || flat(c.label).includes(nq) || c.aka?.some((a) => flat(a).includes(nq)))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  const exact = q.trim().length >= 2 && all.some((c) => sameName(c.label, q) || c.aka?.some((a) => sameName(a, q)));
  const canAdd = q.trim().length >= 2 && !exact;

  const pick = (v: string) => {
    setCrop(v);
    setNewName(null);
    setOpen(false);
    setQ("");
  };

  return (
    <form
      onSubmit={(e) => {
        // Gửi qua startTransition để không mất loại đã chọn khi server báo lỗi
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="crop" value={newName ? "moi" : (crop ?? "")} />
      {newName && <input type="hidden" name="crop_name" value={newName} />}
      <fieldset className="min-w-0">
        <legend className="label">Loại nông sản</legend>
        <p className="-mt-1 mb-2 text-sm text-stone-600">Giá trong ô là giá bà con quanh đây báo. ▲ ▼ là tăng, giảm so với hôm qua.</p>
        <div className="grid grid-cols-3 gap-2" data-testid="common-crops">
          {top.map((c) => (
            <Tile key={c.value} c={c} on={!newName && crop === c.value} pick={() => pick(c.value)} />
          ))}
          {extra && !newName && <Tile c={extra} on pick={() => pick(extra.value)} />}
          {newName && (
            <button type="button" aria-pressed className="flex min-h-28 flex-col items-center justify-center rounded-2xl border-2 border-brand bg-mint p-2 text-center" onClick={() => setOpen(true)}>
              <span className="text-3xl" aria-hidden><Ico e="🧺" /></span>
              <span className="font-semibold leading-tight">{newName}</span>
              <span className="text-sm text-stone-600">Loại mới</span>
            </button>
          )}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex min-h-28 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand bg-white p-2 text-center font-bold text-brand"
          >
            <span className="text-3xl" aria-hidden>＋</span>
            Nông sản khác
          </button>
        </div>
        {open && (
          <div className="mt-3 rounded-2xl bg-stone-50 p-3" data-testid="other-crops">
            <label className="font-semibold" htmlFor="crop_search">Tìm hoặc gõ tên nông sản</label>
            <input
              id="crop_search"
              className="input mt-1"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="VD: bưởi, dừa, sầu riêng"
              autoComplete="off"
              autoFocus
            />
            {q.trim() && exact && <p className="mt-2 text-sm text-stone-600">Đã có trong danh sách, bạn chọn bên dưới nhé.</p>}
            <ul className="mt-2 flex max-h-80 flex-col gap-1 overflow-y-auto">
              {canAdd && (
                <li>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl border-2 border-dashed border-brand bg-white px-3 text-left font-bold text-brand"
                    onClick={() => {
                      setNewName(q.replace(/\s+/g, " ").trim());
                      setCrop(null);
                      setOpen(false);
                      setQ("");
                    }}
                  >
                    ＋ Thêm “{q.trim()}”
                  </button>
                </li>
              )}
              {found.map((c) => (
                <li key={c.value}>
                  <button type="button" className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-white px-3 text-left" onClick={() => pick(c.value)}>
                    <CropThumb k={c.value} icon={c.icon} size="h-9 w-9" text="text-2xl" />
                    <span className="flex-1 font-semibold">{c.label}</span>
                    {c.price != null && <span className="text-sm text-stone-600">{vnd(c.price)}</span>}
                  </button>
                </li>
              ))}
              {!found.length && !canAdd && <li className="p-2 text-stone-600">Gõ ít nhất 2 chữ để thêm loại mới.</li>}
            </ul>
          </div>
        )}
      </fieldset>
      <div>
        <label className="label" htmlFor="price">Giá thương lái mua hôm nay</label>
        <div className="flex items-center gap-2">
          <input id="price" name="price" inputMode="decimal" required className="input text-2xl font-bold" placeholder="7,2" />
          <span className="shrink-0 text-lg font-semibold">ngàn một ký</span>
        </div>
        <p className="mt-1 text-stone-600">Gõ 7,2 là 7.200đ một ký. Giá mua tại ruộng, vườn.</p>
        {cur?.ref && !newName && <p className="mt-1 font-semibold text-brand-dark">Bà con quanh đây đang báo khoảng {cur.ref}.</p>}
      </div>
      <div>
        <label className="label" htmlFor="variety">Giống (nếu biết)</label>
        <input id="variety" name="variety" maxLength={60} className="input" placeholder="VD: OM 18, ST25, Ri6..." key={crop ?? newName ?? ""} defaultValue={crop ? lastVariety[crop] ?? "" : ""} />
      </div>
      {!crop && !newName && state == null && <p className="text-stone-600">Chọn loại nông sản ở trên trước nhé.</p>}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending || (!crop && !newName)}>{pending ? "Đang gửi..." : <><Ico e="📣" /> Báo giá</>}</button>
      <p className="text-sm text-stone-600">Bà con chỉ thấy giá và tên xã, không thấy tên bạn. Mỗi loại mỗi ngày tính 1 lần, báo lại thì sửa giá cũ.</p>
    </form>
  );
}
