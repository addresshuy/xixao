"use client";

import { Camera, CircleAlert, CircleCheck, CircleX, Package, SprayCan } from "lucide-react";
import { useState } from "react";
import { checkLabel, kindOf, type CheckKey, type LabelKind } from "@/lib/check-label";
import { scanLabel } from "@/lib/scan-label";

const KINDS = [
  { key: "thuoc", label: "Thuốc", icon: SprayCan },
  { key: "phan", label: "Phân bón", icon: Package },
] as const;

/** Chụp nhãn từng mặt, app coi chỗ nào có, chỗ nào cần hỏi lại người bán. Máy đọc sót thì người dùng tự đánh dấu đã thấy. */
export function LabelChecker({ today, init }: { today: string; init: LabelKind }) {
  const [kind, setKind] = useState<LabelKind>(init);
  const [texts, setTexts] = useState<string[]>([]);
  /** Mấy dòng chữ to nhất đọc được, hiện khi app không biết tên món. */
  const [lines, setLines] = useState<string[]>([]);
  const [seen, setSeen] = useState<CheckKey[]>([]);
  const [pct, setPct] = useState<number | null>(null);
  const [fail, setFail] = useState(false);

  const restart = (k: LabelKind) => {
    setKind(k);
    setTexts([]);
    setLines([]);
    setSeen([]);
    setFail(false);
  };
  const read = async (file: File | undefined) => {
    if (!file) return;
    setFail(false);
    setPct(0);
    try {
      // Mặt đang chụp đã thấy hai dòng đầu, hoặc đã đủ cả, thì khỏi đọc lượt sau
      const s = await scanLabel(file, setPct, (t) => checkLabel([...texts, t], kindOf(t) ?? kind, today).rows.slice(0, texts.length ? undefined : 2).every((r) => r.state !== "thieu"));
      if (/\p{L}{3,}/u.test(s.text)) {
        setTexts((t) => [...t, s.text]);
        if (!texts.length) setLines(s.lines.slice(0, 2));
        // Quên đổi mục Thuốc / Phân bón: theo chữ ghi trên nhãn
        const real = texts.length ? null : kindOf(s.text);
        if (real) setKind(real);
      } else setFail(true);
    } catch {
      setFail(true);
    }
    setPct(null);
  };

  const result = texts.length ? checkLabel(texts, kind, today) : null;
  const rows = result?.rows.map((r) => (r.state === "thieu" && seen.includes(r.key) ? { ...r, state: "co" as const, note: "Bạn thấy có ghi trên nhãn" } : r)) ?? [];
  const missing = rows.filter((r) => r.state === "thieu").length;
  const bad = !!result?.banned || rows.some((r) => r.state === "xau");

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Kiểm tra món gì">
        {KINDS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={kind === key}
            disabled={pct != null}
            onClick={() => kind !== key && restart(key)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-stone-300 bg-white text-lg font-semibold aria-pressed:border-brand aria-pressed:bg-mint aria-pressed:text-brand-dark"
          >
            <Icon aria-hidden className="h-6 w-6" /> {label}
          </button>
        ))}
      </div>

      {result && (
        <section className="flex flex-col gap-4" aria-live="polite" data-testid="label-result">
          <div className={`rounded-2xl border p-4 ${bad ? "border-red-300 bg-red-50 text-red-900" : missing ? "border-amber-300 bg-amber-50 text-amber-950" : "border-brand bg-mint text-brand-dark"}`} data-testid="label-verdict">
            <p className="text-xl leading-tight font-bold">{result.banned ? "Đừng mua món này" : bad ? "Coi lại hạn dùng" : missing ? `Có ${missing} chỗ cần coi lại` : "Nhãn ghi đủ thông tin"}</p>
            <p>
              {result.banned
                ? `Có chất ${result.banned}, đã bị cấm dùng ở Việt Nam.`
                : bad
                  ? "Máy đọc thấy đã hết hạn. Coi lại trên gói, đúng vậy thì đừng mua."
                  : missing
                    ? "Chụp thêm mặt sau, hoặc hỏi người bán trước khi trả tiền."
                    : "Nhớ coi gói còn nguyên niêm phong và xin hóa đơn."}
            </p>
          </div>
          <div className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-4">
            {result.name && <h2 className="text-xl font-bold">{result.name}</h2>}
            {!result.name && lines.length > 0 && <p className="text-stone-700">Máy đọc được chữ: <b>{lines.join(", ")}</b></p>}
            <ul className="flex flex-col gap-4">
              {rows.map((r) => {
                const [Icon, color] = r.state === "co" ? [CircleCheck, "text-brand"] : r.state === "xau" ? [CircleX, "text-red-700"] : [CircleAlert, "text-amber-700"];
                return (
                  <li key={r.key} className="flex items-start gap-3" data-testid={`check-${r.key}`} data-state={r.state}>
                    <Icon aria-hidden className={`h-7 w-7 shrink-0 ${color}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg leading-tight font-bold">{r.title}</p>
                      <p className="text-stone-600">{r.state === "thieu" ? `Máy chưa thấy. ${r.note}` : r.note}</p>
                      {r.state === "thieu" && (
                        <button type="button" onClick={() => setSeen((s) => [...s, r.key])} className="min-h-11 font-semibold text-brand underline">
                          Tôi thấy có ghi
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {result.foreign && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Bao có in chữ công nghệ hay nguyên liệu nước ngoài. Coi kỹ dòng nhỏ ghi làm ở đâu, công ty nào.</p>}
          </div>
          <p className="rounded-2xl bg-stone-100 p-4 text-stone-800">
            <b>Nhãn đủ chưa chắc là hàng thật.</b> Hàng giả có thể in nhãn giống hệt. Nên mua chỗ quen, có hóa đơn.
          </p>
        </section>
      )}

      {pct != null ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-stone-50 p-4" role="status">
          <p className="text-lg font-semibold">Máy đang đọc chữ trên nhãn…</p>
          <span className="block h-2 overflow-hidden rounded-full bg-stone-200"><span className="block h-full bg-brand" style={{ width: `${Math.max(5, pct)}%` }} /></span>
          <p className="text-stone-600">Lần đầu hơi lâu vì máy phải tải bộ đọc chữ. Ảnh không gửi đi đâu.</p>
        </div>
      ) : (
        <>
          {fail && <p className="font-semibold text-red-800" role="alert">Máy chưa đọc ra chữ. Bạn chụp gần, đủ sáng, chữ nằm ngang rồi thử lại.</p>}
          <label className={`${result && !missing ? "btn-soft" : "btn-primary"} w-full cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>
            <Camera aria-hidden className="h-6 w-6 shrink-0" /> {result ? "Chụp thêm mặt khác" : "Chụp hoặc chọn ảnh nhãn"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              ref={(el) => {
                // Chọn ảnh lúc trang chưa tải xong: đọc bù
                const early = el?.files?.[0];
                if (!el || !early) return;
                el.value = "";
                void read(early);
              }}
              onChange={(e) => {
                void read(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {result && <button type="button" onClick={() => restart(kind)} className="btn-line w-full">Kiểm tra món khác</button>}
        </>
      )}
    </div>
  );
}
