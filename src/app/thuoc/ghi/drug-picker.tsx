"use client";

import { Camera, Check, Search } from "lucide-react";
import { useId, useState } from "react";
import { NumberField } from "@/components/number-field";
import { bannedIn, fold, readLabel, searchDrugs } from "@/lib/drug-search";
import { scanLabel } from "@/lib/scan-label";

export type DrugItem = { key: string; brand: string; active: string; unit: string; phi: number; note: string; treats: string[] };
/** Thuốc ngoài danh mục mà người dùng đã ghi trước đây. */
export type OwnDrug = { name: string; unit: string; phi: number };

/** Thuốc đang chọn. `drug`: trong danh mục; `byActive`: chỉ cùng hoạt chất, tên trên gói khác; `askPhi`: ngày cách ly theo nhãn, không theo danh mục. `khac`: tự ghi. */
export type DrugPick =
  | { type: "drug"; key: string; byActive: boolean; askPhi: boolean; name: string; phi: string }
  | { type: "khac"; name: string; unit: string; phi: string };

type ScanState = { step: "doc"; pct: number } | { step: "loi" } | { step: "xong"; matches: { key: string; by: "ten" | "hoat-chat" }[]; phi: number | null; banned: string | null; other: string | null; lines: string[] };

export const OWN_UNITS = ["gói", "chai"] as const;

/** Chọn thuốc đã phun: gõ tên (gõ theo tiếng đọc cũng được), chụp nhãn cho máy đọc, hoặc tự ghi thuốc chưa có trong danh sách. */
export function DrugPicker({ drugs, own, first, value, onChange }: {
  drugs: DrugItem[];
  own: OwnDrug[];
  /** Thuốc của sâu bệnh đang chọn, hiện trước khi chưa gõ gì. */
  first: string[];
  value: DrugPick | null;
  onChange: (p: DrugPick | null) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  const [scan, setScan] = useState<ScanState | null>(null);

  const cur = value?.type === "drug" ? drugs.find((d) => d.key === value.key) : null;
  const typed = text.trim();
  const keys = typed ? searchDrugs(typed) : [...new Set([...first, ...drugs.map((d) => d.key)])].slice(0, all ? undefined : 4);
  const list = keys.map((k) => drugs.find((d) => d.key === k)).filter((d): d is DrugItem => !!d);
  const mine = own.filter((o) => !typed || fold(o.name).includes(fold(typed))).slice(0, 3);

  const reset = () => {
    setText("");
    setScan(null);
    setAll(false);
  };
  const pick = (d: DrugItem, byActive = false, phi: number | null = null) => {
    reset();
    onChange({ type: "drug", key: d.key, byActive, askPhi: byActive || (phi != null && phi !== d.phi), name: "", phi: String(phi ?? d.phi) });
  };
  const pickOwn = (name: string, unit = "gói", phi: number | null = null) => {
    reset();
    onChange({ type: "khac", name, unit, phi: phi == null ? "" : String(phi) });
  };

  const read = async (file: File | undefined) => {
    if (!file) return;
    setScan({ step: "doc", pct: 0 });
    try {
      const s = await scanLabel(file, (pct) => setScan({ step: "doc", pct }), (t) => readLabel(t).matches.some((m) => m.by === "ten"));
      setScan({ step: "xong", ...readLabel(s.text), lines: s.lines });
    } catch {
      setScan({ step: "loi" });
    }
  };

  const row = (d: DrugItem, onPick: () => void, extra?: string) => (
    <li key={d.key}>
      <button type="button" onClick={onPick} className="flex min-h-14 w-full flex-col justify-center px-4 py-2 text-left active:bg-mint" data-testid={`pick-${d.key}`}>
        <span className="text-lg leading-tight"><b>{d.brand}</b></span>
        <span className="leading-tight text-stone-600">{extra ?? [d.active, d.treats.length ? `trị ${d.treats.slice(0, 2).join(", ").toLowerCase()}` : ""].filter(Boolean).join(", ")}</span>
      </button>
    </li>
  );

  if (value) {
    const banned = value.type === "khac" ? bannedIn(value.name) : null;
    return (
      <div className="flex flex-col gap-3" data-testid="drug-picked">
        <p className="text-lg leading-tight font-semibold">Thuốc đã phun</p>
        <div className="flex items-start gap-3 rounded-2xl border border-brand bg-mint p-3">
          <Check aria-hidden className="mt-0.5 h-7 w-7 shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            {cur && value.type === "drug" ? (
              <>
                <p className="text-xl leading-tight font-bold">{value.byActive ? value.name || cur.active : cur.brand}</p>
                <p className="text-stone-700">{value.byActive ? `Cùng chất với ${cur.brand}` : cur.active}</p>
                {cur.treats.length > 0 && <p className="text-stone-700">Trị {cur.treats.join(", ").toLowerCase()}</p>}
                <p className="text-stone-700">{cur.note}</p>
              </>
            ) : (
              <>
                <p className="text-xl leading-tight font-bold">{(value.type === "khac" && value.name) || "Thuốc khác"}</p>
                <p className="text-stone-700">Chưa có trong danh sách của app, bạn tự ghi.</p>
              </>
            )}
          </div>
          <button type="button" onClick={() => onChange(null)} className="min-h-11 shrink-0 px-2 font-bold text-brand-dark underline">Đổi</button>
        </div>
        {value.type === "khac" && (
          <>
            <label>
              <span className="label">Tên ghi trên gói</span>
              <input value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} maxLength={60} className="input" placeholder="Ví dụ: Chess 50WG" />
            </label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Loại bao bì">
              {OWN_UNITS.map((u) => (
                <button key={u} type="button" aria-pressed={value.unit === u} onClick={() => onChange({ ...value, unit: u })} className="min-h-12 rounded-2xl border border-stone-300 bg-white text-lg font-semibold aria-pressed:border-brand aria-pressed:bg-mint aria-pressed:text-brand-dark">
                  {u === "gói" ? "Gói" : "Chai"}
                </button>
              ))}
            </div>
          </>
        )}
        {value.type === "drug" && value.byActive && (
          <label>
            <span className="label">Tên ghi trên gói (không bắt buộc)</span>
            <input value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} maxLength={40} className="input" />
          </label>
        )}
        {(value.type === "khac" || value.askPhi) && (
          <NumberField
            label="Phun xong mấy ngày mới được thu?"
            value={value.phi}
            onChange={(phi) => onChange({ ...value, phi })}
            unit="ngày"
            placeholder="7"
            read={'Coi dòng "Thời gian cách ly" trên nhãn. Không thấy thì hỏi đại lý.'}
          />
        )}
        {banned && <Banned name={banned} />}
        <input type="hidden" name="item" value={value.type === "drug" ? value.key : "khac"} />
        {(value.type === "khac" || value.byActive) && <input type="hidden" name="item_name" value={value.name} />}
        {(value.type === "khac" || value.askPhi) && <input type="hidden" name="item_phi" value={value.phi} />}
        {value.type === "khac" && <input type="hidden" name="item_unit" value={value.unit} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2" data-testid="drug-picker">
      <label htmlFor={id} className="text-lg leading-tight font-semibold">Thuốc đã phun</label>
      <div className="flex items-center gap-2 rounded-2xl border border-stone-300 bg-white pl-4 focus-within:border-brand">
        <Search aria-hidden className="h-6 w-6 shrink-0 text-stone-600" />
        <input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // đang tìm thuốc, chưa phải lưu
            if (typed && list[0]) pick(list[0]);
          }}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Gõ tên thuốc"
          className="min-h-14 w-full min-w-0 bg-transparent pr-4 text-xl outline-none placeholder:text-stone-500"
          aria-describedby={`${id}-goi-y`}
        />
      </div>
      <p id={`${id}-goi-y`} className="leading-tight text-stone-600">Đọc sao gõ vậy cũng được: chét, bim, an vin. Hoặc gõ tên bệnh: rầy nâu.</p>

      <label className="btn-soft w-full cursor-pointer focus-within:ring-2 focus-within:ring-brand">
        <Camera aria-hidden className="h-6 w-6 shrink-0" /> Chụp hoặc chọn ảnh nhãn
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
          disabled={scan?.step === "doc"}
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>

      {scan && (
        <div className="flex flex-col gap-2 rounded-2xl bg-stone-50 p-3" role="status" aria-live="polite" data-testid="scan">
          {scan.step === "doc" && (
            <>
              <p className="text-lg font-semibold">Máy đang đọc chữ trên nhãn…</p>
              <span className="block h-2 overflow-hidden rounded-full bg-stone-200"><span className="block h-full bg-brand" style={{ width: `${Math.max(5, scan.pct)}%` }} /></span>
              <p className="text-stone-600">Lần đầu hơi lâu vì máy phải tải bộ đọc chữ. Ảnh không gửi đi đâu.</p>
            </>
          )}
          {scan.step === "loi" && <p className="font-semibold text-red-800">Chưa đọc được ảnh. Bạn chụp lại, hoặc gõ tên ở trên.</p>}
          {scan.step === "xong" && (
            <>
              {scan.banned && <Banned name={scan.banned} />}
              {scan.matches.length > 0 ? (
                <>
                  <p className="text-lg font-semibold">{scan.matches.length > 1 ? "Có phải một trong các thuốc này không?" : "Có phải thuốc này không?"}</p>
                  <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                    {scan.matches.slice(0, 4).map((m) => {
                      const d = drugs.find((x) => x.key === m.key);
                      if (!d) return null;
                      return m.by === "ten" ? row(d, () => pick(d, false, scan.phi)) : row({ ...d, brand: `Thuốc có chất ${d.active}` }, () => pick(d, true, scan.phi), `Nhãn ghi chất này, cùng chất với ${d.brand}`);
                    })}
                  </ul>
                </>
              ) : (
                <p>{scan.other ? `Nhãn ghi chất ${scan.other}, chưa có trong danh sách. Chạm vào dòng dưới để ghi, rồi sửa tên theo gói:` : scan.lines.length ? "Thuốc này chưa có trong danh sách. Máy đọc được mấy chữ dưới đây, chạm vào dòng đúng tên thuốc:" : "Máy chưa đọc ra chữ. Bạn chụp gần, đủ sáng, cho tên thuốc nằm ngang rồi thử lại."}</p>
              )}
              {scan.matches.length === 0 && [...(scan.other ? [`Thuốc có chất ${scan.other}`] : []), ...scan.lines].map((l) => (
                <button key={l} type="button" onClick={() => pickOwn(l, "gói", scan.phi)} className="btn-line w-full justify-start! text-left">{l}</button>
              ))}
            </>
          )}
        </div>
      )}

      {!(scan?.step === "xong" && scan.matches.length > 0 && !typed) && (list.length > 0 || mine.length > 0) && (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200" data-testid="drug-list">
          {mine.map((o) => (
            <li key={`rieng-${o.name}`}>
              <button type="button" onClick={() => pickOwn(o.name, o.unit, o.phi)} className="flex min-h-14 w-full flex-col justify-center px-4 py-2 text-left active:bg-mint">
                <b className="text-lg leading-tight">{o.name}</b>
                <span className="leading-tight text-stone-600">Bạn đã ghi lần trước</span>
              </button>
            </li>
          ))}
          {list.map((d) => row(d, () => pick(d)))}
        </ul>
      )}
      {!typed && !all && (
        <button type="button" onClick={() => setAll(true)} className="min-h-11 font-semibold text-brand underline">Xem hết {drugs.length} thuốc</button>
      )}
      {typed && (
        <button type="button" onClick={() => pickOwn(typed)} className="btn-line w-full" data-testid="own-drug">
          {list.length ? "Không phải, ghi" : "Chưa có trong danh sách, ghi"} “{typed}”
        </button>
      )}
    </div>
  );
}

function Banned({ name }: { name: string }) {
  return (
    <p className="rounded-2xl bg-red-50 p-3 font-semibold text-red-900" role="alert">
      Có chất {name}, đã bị cấm dùng ở Việt Nam. Đừng phun thuốc này, hỏi cán bộ khuyến nông xã.
    </p>
  );
}
