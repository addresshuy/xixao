"use client";

import { useState } from "react";
import { Pick } from "@/app/cho/chot/deal-form";
import { checkDay, DURATIONS, formatDur, formatTime, NO_SLOT, SHIFTS, shiftOf, startsOf, swingText, type Shift, type Slot, type SlotItem } from "@/lib/gio";
import { DayNotes } from "./day-notes";
import { SelectBox } from "./select-box";

/**
 * Mấy giờ bắt đầu, làm chừng bao lâu. Bấm buổi là đủ, giờ và thời gian thì tuỳ.
 * `busy`: việc khác của mình trong ngày đó, chọn giờ xong thấy liền có trùng hay không.
 */
export function SlotFields({ value = NO_SLOT, busy, trip = false, self, onChange }: { value?: Slot; busy: SlotItem[]; trip?: boolean; self?: Partial<SlotItem>; onChange?: (s: Slot) => void }) {
  const [s, setS] = useState<Slot>({ ...value, shift: value.start != null ? shiftOf(value.start) : value.shift });
  const set = (n: Slot) => {
    setS(n);
    onChange?.(n);
  };
  const me: SlotItem = { ref: "job:moi", date: "", who: null, phone: null, lat: null, lng: null, dayPaid: false, name: trip ? "chuyến này" : "việc này", ...self, sure: true, ...s };
  const check = busy.length && (s.start != null || s.shift) ? checkDay([...busy, me]) : null;
  // Chỉ nói chuyện dính tới việc đang ghi
  const notes = check?.notes.filter((n) => n.text.toLowerCase().includes(me.name.toLowerCase())) ?? [];
  const opts = s.shift ? startsOf(s.shift) : [];
  const starts = s.start != null && !opts.includes(s.start) ? [...opts, s.start].sort((a, b) => a - b) : opts;
  const durs = s.dur && !DURATIONS.includes(s.dur) ? [...DURATIONS, s.dur].sort((a, b) => a - b) : DURATIONS;
  return (
    <div className="flex flex-col gap-3" data-testid="slot-fields">
      {busy.length > 0 && !notes.length && (
        <div className="rounded-2xl bg-amber-50 p-3 text-amber-950" data-testid="busy-day">
          <b>Ngày này bạn đã có:</b>
          <BusyList items={busy} />
        </div>
      )}
      <div>
        <span className="label text-lg!">{trip ? "Mấy giờ tới lấy?" : "Mấy giờ bắt đầu?"}</span>
        <Pick<Shift> label={trip ? "Mấy giờ tới lấy" : "Mấy giờ bắt đầu"} name="shift" value={s.shift} onPick={(v) => set({ ...s, shift: v, start: s.start != null && shiftOf(s.start) === v ? s.start : null })} options={SHIFTS.map(({ v, t }) => ({ v, t }))} />
      </div>
      {s.shift && (
        <SelectBox label={trip ? "Giờ tới lấy" : "Giờ bắt đầu"} name="start" testid="slot-start" value={s.start == null ? "" : String(s.start)} onChange={(v) => set({ ...s, start: v ? Number(v) : null })} options={[{ value: "", label: "Chưa rõ giờ" }, ...starts.map((m) => ({ value: String(m), label: formatTime(m) }))]} />
      )}
      <SelectBox label={trip ? "Cả chuyến chừng bao lâu" : "Làm chừng bao lâu"} name="dur" testid="slot-dur" value={s.dur ? String(s.dur) : ""} onChange={(v) => set({ ...s, dur: v ? Number(v) : null })} options={[{ value: "", label: "Chưa rõ" }, ...durs.map((m) => ({ value: String(m), label: m === 240 && !trip ? "4 tiếng, một buổi" : m === 540 && !trip ? "9 tiếng, cả ngày" : formatDur(m) }))]} />
      {swingText(s) && <p className="text-stone-600">{swingText(s)}.</p>}
      {check && notes.length > 0 && <DayNotes check={{ level: notes[0].level, notes }} call={false} />}
    </div>
  );
}

export function BusyList({ items }: { items: SlotItem[] }) {
  return (
    <ul>
      {items.map((x) => (
        <li key={x.ref}>
          <span className="first-letter:uppercase inline-block">{x.name}</span>, {x.start != null ? `${formatTime(x.start)}${x.dur ? ` đến khoảng ${formatTime(x.start + x.dur)}` : ""}` : x.shift ? SHIFTS.find((y) => y.v === x.shift)!.full.toLowerCase() : "chưa ghi giờ"}
        </li>
      ))}
    </ul>
  );
}
