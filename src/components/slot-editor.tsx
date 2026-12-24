"use client";

import { Clock } from "lucide-react";
import { useState, useTransition } from "react";
import { adjustSlot, saveSlot } from "@/app/lich-lam/gio-actions";
import { slotText, swingText, type Slot, type SlotItem } from "@/lib/gio";
import { SlotFields } from "./slot-fields";

const FAIL = <p className="font-semibold text-red-700" role="alert">Chưa lưu được. Bạn thử lại nhé.</p>;

/** Form ghi giờ cho một việc đã có trong lịch. */
export function SlotForm({ item, busy, trip = false, onDone }: { item: Slot & { ref: string; lat?: number | null; lng?: number | null }; busy: SlotItem[]; trip?: boolean; onDone?: () => void }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <form
      className="flex flex-col gap-3"
      aria-label="Ghi giờ"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const ok = await saveSlot(fd);
          setFailed(!ok);
          if (ok) onDone?.();
        });
      }}
    >
      <input type="hidden" name="ref" value={item.ref} />
      <SlotFields value={item} busy={busy} trip={trip} self={{ lat: item.lat ?? null, lng: item.lng ?? null }} />
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Lưu giờ"}</button>
      {failed && FAIL}
    </form>
  );
}

/** Dòng giờ trên thẻ việc: đã ghi thì cho sửa, chưa ghi thì nhắc ghi; hôm nay có thêm nút làm lâu hơn, xong rồi. */
export function SlotLine({ item, busy, trip = false, isToday = false }: { item: SlotItem; busy: SlotItem[]; trip?: boolean; isToday?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const text = slotText(item);
  const change = (c: "them" | "xong") => start(async () => setFailed(!(await adjustSlot(item.ref, c))));
  if (open)
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-3">
        <SlotForm item={item} busy={busy} trip={trip} onDone={() => setOpen(false)} />
        <button type="button" className="min-h-11 text-stone-600 underline" onClick={() => setOpen(false)}>Thôi</button>
      </div>
    );
  return (
    <div className="flex flex-col gap-2" data-testid="slot-line">
      {text ? (
        <div className="flex items-start gap-2">
          <Clock aria-hidden className="mt-0.5 h-6 w-6 shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            <b className="block text-lg leading-tight">{text}</b>
            {swingText(item) && <span className="text-stone-600">{swingText(item)}</span>}
          </div>
          <button type="button" onClick={() => setOpen(true)} className="-my-2 min-h-11 shrink-0 px-1 font-semibold text-brand underline">{item.start != null && item.dur ? "Sửa giờ" : "Ghi rõ giờ"}</button>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="btn-line"><Clock aria-hidden className="h-6 w-6 shrink-0" /> Ghi giờ để khỏi trùng việc</button>
      )}
      {isToday && item.start != null && item.dur != null && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={pending} onClick={() => change("them")} className="btn-line px-2!">Thêm 1 tiếng</button>
          <button type="button" disabled={pending} onClick={() => change("xong")} className="btn-line px-2!">Vừa xong</button>
        </div>
      )}
      {failed && FAIL}
    </div>
  );
}
