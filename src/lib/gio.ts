/** Giờ giấc của việc, chuyến trong một ngày: đổi ra lời nói, và coi có trùng giờ, sát giờ không. */
import { distanceKm } from "./geo";

export type Shift = "sang" | "trua" | "chieu";
/** start: phút tính từ 0 giờ; dur: làm chừng bao nhiêu phút. */
export type Slot = { shift: Shift | null; start: number | null; dur: number | null };
export type SlotKind = "job" | "own_job" | "trip" | "own_trip";

export type SlotItem = Slot & {
  ref: `${SlotKind}:${string}`;
  date: string;
  /** Ví dụ "Gặt lúa cho Chú Tám". */
  name: string;
  who: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  /** Đã hẹn, đã chốt. Mới gọi mà chưa chốt thì false. */
  sure: boolean;
  /** Trả công theo ngày: thường là làm cả ngày. */
  dayPaid: boolean;
};

export const NO_SLOT: Slot = { shift: null, start: null, dur: null };
export const SHIFTS: { v: Shift; t: string; full: string }[] = [
  { v: "sang", t: "Sáng", full: "Buổi sáng" },
  { v: "trua", t: "Trưa", full: "Buổi trưa" },
  { v: "chieu", t: "Chiều", full: "Buổi chiều" },
];
export const shiftOf = (start: number): Shift => (start < 660 ? "sang" : start < 780 ? "trua" : "chieu");
/** Đọc buổi từ chữ đã ghi, ví dụ "Buổi sáng", "6 giờ rưỡi sáng". */
export const shiftFromText = (s: string | null | undefined): Shift | null => SHIFTS.find((x) => s?.toLowerCase().includes(x.t.toLowerCase()))?.v ?? (s?.toLowerCase().includes("tối") ? "chieu" : null);

/** Giờ chọn được của từng buổi, cách nhau nửa tiếng. */
export const startsOf = (s: Shift) => {
  const [from, to] = s === "sang" ? [180, 630] : s === "trua" ? [660, 750] : [780, 1200];
  return Array.from({ length: (to - from) / 30 + 1 }, (_, i) => from + i * 30);
};
export const DURATIONS = [30, 60, 90, 120, 180, 240, 300, 360, 480, 540, 600];

/** 390 → "6 giờ rưỡi sáng". */
export function formatTime(min: number) {
  const m = Math.round(min / 5) * 5;
  const h = Math.floor(m / 60);
  const part = h >= 24 ? "khuya" : h < 11 ? "sáng" : h < 13 ? "trưa" : h < 19 ? "chiều" : "tối";
  const hour = h >= 24 ? h - 24 : h >= 13 ? h - 12 : h;
  const rest = m % 60;
  return `${hour} giờ${rest === 30 ? " rưỡi" : rest ? ` ${rest}` : ""} ${part}`;
}
/** 150 → "2 tiếng rưỡi". */
export function formatDur(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} phút`;
  return `${h} tiếng${m === 30 ? " rưỡi" : m ? ` ${m} phút` : ""}`;
}

/** Việc đồng áng hay xê dịch: tính có thể xong sớm hoặc trễ chừng một phần tư thời gian, từ 30 tới 90 phút. */
export const swing = (dur: number) => Math.min(90, Math.max(30, Math.round((dur * 0.25) / 15) * 15));

/** Đi từ việc này qua việc kia mất chừng mấy phút (đường quê, 25 km một giờ); chưa rõ chỗ thì tính 20 phút. */
export function travelMin(a: Pick<SlotItem, "lat" | "lng">, b: Pick<SlotItem, "lat" | "lng">) {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return 20;
  const km = distanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });
  return Math.max(5, Math.ceil(((km * 1.3) / 25) * 12) * 5);
}

/** "6 giờ sáng đến khoảng 10 giờ sáng"; chưa ghi giờ thì null. */
export function slotText(s: Slot): string | null {
  if (s.start != null) return s.dur ? `${formatTime(s.start)} đến khoảng ${formatTime(s.start + s.dur)}` : formatTime(s.start);
  const shift = SHIFTS.find((x) => x.v === s.shift)?.full ?? null;
  return s.dur ? [shift, `chừng ${formatDur(s.dur)}`].filter(Boolean).join(", ") : shift;
}
/** Giờ hẹn ghi kèm chuyến cho bên kia thấy: "6 giờ rưỡi sáng", hoặc "Buổi sáng". */
export const slotLabel = (s: Slot) => (s.start != null ? formatTime(s.start) : (SHIFTS.find((x) => x.v === s.shift)?.full ?? null));
const bare = (min: number) => formatTime(min).replace(/ (sáng|trưa|chiều|tối|khuya)$/, "");
/** Xong sớm nhất và trễ nhất, để người ta liệu trước. */
export const swingText = (s: Slot) =>
  s.start != null && s.dur ? `Lẹ thì ${bare(s.start + s.dur - Math.min(swing(s.dur), s.dur / 2))}, chậm thì ${bare(s.start + s.dur + swing(s.dur))} mới xong` : null;

export type Level = "clash" | "tight" | "ask" | "ok";
export type Note = { level: Level; text: string; /** Việc cần gọi để dời giờ hoặc hỏi giờ. */ call: SlotItem | null };
export type DayCheck = { level: Level; notes: Note[] } | null;

const order = (s: Slot) => s.start ?? (s.shift === "sang" ? 420 : s.shift === "trua" ? 660 : s.shift === "chieu" ? 810 : 1500);
export const byTime = (a: Slot, b: Slot) => order(a) - order(b);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Coi các việc trong MỘT ngày có đụng nhau không. Dưới 2 việc, hoặc chưa hẹn chắc việc nào, thì null.
 * clash: chồng giờ; tight: kịp nếu đúng giờ, nhưng việc trước kéo dài là trễ; ask: chưa đủ giờ để biết; ok: còn dư.
 */
export function checkDay(items: SlotItem[]): DayCheck {
  if (items.length < 2 || !items.some((x) => x.sure)) return null;
  const notes: Note[] = [];
  const timed = items.filter((x) => x.start != null).sort(byTime);
  const loose = items.filter((x) => x.start == null);

  // Việc xong trễ nhất tính tới lúc này: việc sau phải so với nó
  let prev: SlotItem | null = null;
  const clashed = new Set<string>();
  const noDur: SlotItem[] = [];
  for (const b of timed) {
    for (const a of timed) {
      if (a === b || clashed.has(`${b.ref}${a.ref}`) || byTime(a, b) > 0) continue;
      const end = a.start! + (a.dur ?? 0);
      if (a.start === b.start || end > b.start!) {
        clashed.add(`${a.ref}${b.ref}`);
        notes.push({
          level: "clash",
          text: a.start === b.start ? `${cap(a.name)} và ${b.name} cùng bắt đầu lúc ${formatTime(b.start!)}.` : `${cap(a.name)} tới khoảng ${formatTime(end)} mới xong, mà ${b.name} bắt đầu lúc ${formatTime(b.start!)}.`,
          call: b.sure && !a.sure ? a : b,
        });
      }
    }
    if (prev && !clashed.has(`${prev.ref}${b.ref}`)) {
      if (prev.dur == null) noDur.push(prev);
      else {
        const end = prev.start! + prev.dur;
        const gap = b.start! - end;
        const road = travelMin(prev, b);
        const late = swing(prev.dur);
        const spare = gap - road;
        if (spare < 0)
          notes.push({ level: "tight", text: `${cap(prev.name)} xong khoảng ${formatTime(end)}, ${b.name} bắt đầu ${formatTime(b.start!)}. Đi đường chừng ${road} phút nên dễ tới trễ.`, call: b });
        else if (spare < late)
          notes.push({ level: "tight", text: `${cap(prev.name)} xong khoảng ${formatTime(end)}, ${b.name} bắt đầu ${formatTime(b.start!)}. Làm chậm quá ${spare < 15 ? "một chút" : `${Math.floor(spare / 5) * 5} phút`} là trễ việc sau.`, call: b });
        else notes.push({ level: "ok", text: `${cap(prev.name)} có làm chậm ${formatDur(Math.floor(spare / 15) * 15)} vẫn kịp tới ${b.name}.`, call: null });
      }
    }
    if (!prev || b.start! + (b.dur ?? 0) >= prev.start! + (prev.dur ?? 0)) prev = b;
  }

  for (const x of loose) {
    const same = x.shift ? items.find((y) => y !== x && (y.start != null ? shiftOf(y.start) : y.shift) === x.shift) : null;
    // Hai việc cùng buổi mà đều chưa có giờ: nói một lần là đủ
    if (same && same.start == null && loose.indexOf(same) < loose.indexOf(x)) continue;
    const text = same
      ? `${cap(x.name)} và ${same.name} cùng ${SHIFTS.find((s) => s.v === x.shift)!.full.toLowerCase()}. Hỏi rõ giờ để khỏi trùng.`
      : x.dayPaid
        ? `Chưa ghi giờ ${x.name}. Trả công theo ngày thì thường làm cả ngày.`
        : `Chưa ghi giờ ${x.name}.`;
    notes.push({ level: "ask", text, call: x });
  }
  for (const x of noDur) notes.push({ level: "ask", text: `Chưa ghi ${x.name} làm chừng bao lâu.`, call: null });

  const rank: Level[] = ["clash", "tight", "ask", "ok"];
  notes.sort((a, b) => rank.indexOf(a.level) - rank.indexOf(b.level));
  return { level: notes[0]?.level ?? "ok", notes };
}

export const LEVEL_TITLE: Record<Level, string> = {
  clash: "Bị trùng giờ",
  tight: "Sát giờ, coi chừng trễ",
  ask: "Chưa rõ giờ, hỏi lại cho chắc",
  ok: "Đủ giờ làm hết",
};
/** Nhãn ngắn trên nút ngày. */
export const LEVEL_SHORT: Record<Level, string | null> = { clash: "Trùng giờ", tight: "Sát giờ", ask: "Chưa rõ giờ", ok: null };

/** Đọc giờ gửi từ form (ô shift, start, dur). */
export function readSlot(fd: FormData): Slot {
  const n = (k: string, lo: number, hi: number) => {
    const s = String(fd.get(k) ?? "");
    const v = /^\d{1,4}$/.test(s) ? Number(s) : null;
    return v != null && v >= lo && v <= hi ? v : null;
  };
  const start = n("start", 0, 1439);
  const shift = String(fd.get("shift") ?? "");
  return { start, dur: n("dur", 15, 1440), shift: start != null ? shiftOf(start) : (SHIFTS.find((x) => x.v === shift)?.v ?? null) };
}
export const hasSlot = (s: Slot) => s.start != null || s.dur != null || s.shift != null;
