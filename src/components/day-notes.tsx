import { CircleAlert, CircleCheck, CircleHelp, Phone, TriangleAlert } from "lucide-react";
import { localPhone } from "@/lib/constants";
import { LEVEL_TITLE, type DayCheck, type Level } from "@/lib/gio";

const TONE: Record<Level, [string, typeof CircleAlert]> = {
  clash: ["border-red-300 bg-red-50 text-red-900", CircleAlert],
  tight: ["border-amber-400 bg-amber-50 text-amber-950", TriangleAlert],
  ask: ["border-stone-300 bg-stone-50 text-stone-800", CircleHelp],
  ok: ["border-green-200 bg-mint text-brand-dark", CircleCheck],
};

/** Ngày có từ 2 việc: trùng giờ, sát giờ, chưa rõ giờ hay đủ giờ; kèm nút gọi người cần dời giờ. */
export function DayNotes({ check, call = true }: { check: DayCheck; call?: boolean }) {
  if (!check) return null;
  const [cls, Icon] = TONE[check.level];
  const people = call ? [...new Map(check.notes.filter((n) => n.level !== "ok" && n.call?.phone).map((n) => [n.call!.phone!, { who: n.call!.who, ask: n.level === "ask" }])).entries()].slice(0, 2) : [];
  return (
    <section className={`flex flex-col gap-2 rounded-2xl border p-4 ${cls}`} data-testid="day-check" data-level={check.level} role="status">
      <b className="flex items-center gap-2 text-lg leading-tight"><Icon aria-hidden className="h-6 w-6 shrink-0" /> {LEVEL_TITLE[check.level]}</b>
      {check.notes.map((n, i) => <p key={i}>{n.text}</p>)}
      {people.map(([phone, p]) => (
        <a key={phone} href={`tel:+84${localPhone(phone).replace(/^0/, "")}`} className="btn-line bg-white!">
          <Phone aria-hidden className="h-6 w-6 shrink-0" /> Gọi {p.who ?? "người hẹn"} {p.ask ? "hỏi giờ" : "dời giờ"}
        </a>
      ))}
    </section>
  );
}
