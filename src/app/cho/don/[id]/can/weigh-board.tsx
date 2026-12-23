"use client";

import { Check, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ico } from "@/components/ico";
import { bagKg, kgExact, kgNum, weighUnit, type WeighMode } from "@/lib/deal";
import { formatVND } from "@/lib/money";
import { finishWeigh, syncWeigh, type WeighOp } from "../../actions";
import { Row } from "../parts";

export type Weigh = { id: string; pos: number; kg: number; bags: number; gross: number | null; tare: number | null };
type Saved = { mode: WeighMode; ops: WeighOp[] };

/** Áp các việc còn giữ trên máy (thêm, sửa, bỏ) lên danh sách đã có trên máy chủ. */
function apply(list: Weigh[], ops: WeighOp[]): Weigh[] {
  let out = [...list];
  for (const o of ops) {
    if (o.op === "add" || o.op === "them") {
      if (!out.some((w) => w.id === o.id)) out.push({ id: o.id, pos: o.pos!, kg: o.kg!, bags: o.bags ?? 1, gross: o.gross ?? null, tare: o.tare ?? null });
    } else if (o.op === "sua") out = out.map((w) => (w.id === o.id ? { ...w, kg: o.kg! } : w));
    else out = out.filter((w) => w.id !== o.id);
  }
  return out.sort((a, b) => a.pos - b.pos);
}

const num = (raw: string) => {
  const s = raw.trim().replace(/\s/g, "");
  const n = Number(/^\d{1,3}(\.\d{3})+(,\d)?$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 10) / 10 : null;
};
const uid = () => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)));

const MODES: { v: WeighMode; icon: string; t: string; s: string }[] = [
  { v: "bao", icon: "📦", t: "Từng bao", s: "Mỗi bao 40 tới 50 ký, có số lẻ" },
  { v: "nhieu", icon: "⚖", t: "Nhiều bao một lần", s: "Cân bàn, mỗi lần 4 tới 5 bao" },
  { v: "xe", icon: "🚚", t: "Cân cả xe", s: "Cân xe có hàng, rồi cân xe không" },
];

/**
 * Bảng cân: chọn kiểu cân, bấm số, sửa, xem bảng, gửi bên kia xác nhận.
 * Mỗi lần bấm đều giữ trên máy trước rồi mới gửi lên, nên mất sóng hay tắt máy cũng không mất số.
 */
export function WeighBoard({ offerId, initial, initialMode, price, otherName, hasOther, itemName, defaultTare, edits }: {
  offerId: string;
  initial: Weigh[];
  initialMode: WeighMode | null;
  price: number;
  otherName: string;
  hasOther: boolean;
  itemName: string;
  defaultTare: number | null;
  edits: number;
}) {
  const router = useRouter();
  const key = `xx-can:${offerId}`;
  const [server, setServer] = useState(initial);
  const [ops, setOps] = useState<WeighOp[]>([]);
  const [mode, setMode] = useState<WeighMode | null>(initialMode);
  const [view, setView] = useState<"can" | "bang">("can");
  const [digits, setDigits] = useState("");
  const [ask, setAsk] = useState<number | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [tare, setTare] = useState<number | null>(defaultTare);
  const [tareOpen, setTareOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const [bags, setBags] = useState("5");
  const [gross, setGross] = useState("");
  const [empty, setEmpty] = useState("");

  const opsRef = useRef<WeighOp[]>([]);
  const modeRef = useRef<WeighMode | null>(initialMode);
  const busy = useRef(false);

  const store = useCallback(
    (next: WeighOp[]) => {
      opsRef.current = next;
      setOps(next);
      try {
        if (next.length) localStorage.setItem(key, JSON.stringify({ mode: modeRef.current ?? "bao", ops: next } satisfies Saved));
        else localStorage.removeItem(key);
      } catch {
        // Máy không cho lưu: vẫn gửi lên bình thường
      }
    },
    [key],
  );

  const flush = useCallback(async (): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true;
    try {
      while (opsRef.current.length && modeRef.current) {
        const batch = opsRef.current.slice(0, 200);
        const res = await syncWeigh(offerId, modeRef.current, batch).catch(() => "mang");
        if (res === "mang") {
          setOffline(true);
          return false;
        }
        setOffline(false);
        if (res !== "ok") {
          setMsg(res === "locked" ? "Bảng cân đã gửi bên kia xác nhận, không ghi thêm được." : "Có lần cân chưa lưu được. Bạn coi lại số giúp mình.");
          return false;
        }
        setServer((cur) => apply(cur, batch));
        store(opsRef.current.slice(batch.length));
      }
      return true;
    } finally {
      busy.current = false;
    }
  }, [offerId, store]);

  // Mở lại: lấy số còn giữ trên máy. Có sóng lại thì tự gửi.
  useEffect(() => {
    let saved: Saved | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null;
    } catch {
      saved = null;
    }
    const t = setTimeout(() => {
      if (saved?.ops?.length) {
        modeRef.current = modeRef.current ?? saved.mode;
        setMode(modeRef.current);
        store(saved.ops);
        void flush();
      }
    }, 0);
    const again = () => void flush();
    const timer = setInterval(() => {
      if (opsRef.current.length) again();
    }, 8000);
    window.addEventListener("online", again);
    return () => {
      clearTimeout(t);
      clearInterval(timer);
      window.removeEventListener("online", again);
    };
  }, [key, store, flush]);

  const list = useMemo(() => apply(server, ops), [server, ops]);
  const unit = weighUnit(mode);
  const total = Math.round(list.reduce((s, w) => s + w.kg * 10, 0)) / 10;
  const bagCount = list.reduce((s, w) => s + w.bags, 0);
  const push = (o: Omit<WeighOp, "op_id">) => {
    store([...opsRef.current, { ...o, op_id: uid() }]);
    setMsg(null);
    void flush();
  };

  const chosen = edit ? list.find((w) => w.id === edit) : null;
  const deduct = mode === "xe" || !tare ? 0 : Math.round((bagCount / tare) * 10) / 10;
  const net = Math.round((total - deduct) * 10) / 10;

  function addKg(kg: number, sure = false) {
    const ks = list.map((w) => w.kg);
    if (!sure && mode === "bao" && ks.length >= 3 && (kg < Math.min(...ks) * 0.7 || kg > Math.max(...ks) * 1.3)) {
      setAsk(kg);
      return;
    }
    push({ op: "add", id: uid(), pos: (list.at(-1)?.pos ?? 0) + 1, kg, bags: mode === "nhieu" ? Math.max(1, Math.min(1000, Number.parseInt(bags, 10) || 1)) : 1 });
    setDigits("");
    setAsk(null);
  }

  function tap(k: string) {
    if (ask != null) return;
    if (k === "xoa") return setDigits((d) => d.slice(0, -1));
    if (k === "chan") {
      const n = num(digits);
      if (n) addKg(n);
      return;
    }
    if (mode === "bao") {
      const d = digits === "0" ? k : digits + k;
      if (d.length < 3) return setDigits(d);
      const kg = Number(d) / 10;
      setDigits("");
      if (kg > 0) addKg(kg);
      return;
    }
    if (k === "," && (digits === "" || digits.includes(","))) return;
    const d = digits + k;
    if (/^\d{0,5}(,\d?)?$/.test(d)) setDigits(d);
  }

  async function finish() {
    setSending(true);
    setMsg(null);
    // Đang có lượt gửi dở thì chờ xong rồi mới chốt bảng
    for (let i = 0; i < 40 && busy.current; i++) await new Promise((r) => setTimeout(r, 250));
    const ok = await flush();
    const res = ok ? await finishWeigh(offerId, mode === "xe" ? null : tare).catch(() => "mang") : "mang";
    if (res === "ok") {
      router.push(`/cho/don/${offerId}`);
      router.refresh();
      return;
    }
    setSending(false);
    setMsg(res === "mang" ? "Chưa có sóng nên chưa gửi được. Số cân vẫn giữ trên máy, có sóng thì bấm lại." : res === "empty" ? "Chưa cân lần nào." : "Chưa gửi được. Bạn thử lại nhé.");
  }

  if (!mode) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-extrabold text-brand">Cân kiểu nào?</h1>
        <p className="text-stone-600">{itemName}, giá {formatVND(price)} một ký</p>
        {MODES.map((m) => (
          <button key={m.v} type="button" onClick={() => { modeRef.current = m.v; setMode(m.v); }} className="card flex min-h-20 items-center gap-4 text-left">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint text-3xl text-brand" aria-hidden><Ico e={m.icon} /></span>
            <span>
              <b className="block text-lg leading-tight">{m.t}</b>
              <span className="text-stone-600">{m.s}</span>
            </span>
          </button>
        ))}
        <p className="rounded-2xl bg-mint p-3 text-brand-dark">Đang cân dở mà tắt máy, có người gọi tới cũng không mất. Mở lại là cân tiếp.</p>
      </div>
    );
  }

  const status = (offline || msg) && (
    <p className={`rounded-2xl p-3 ${msg ? "bg-red-50 font-semibold text-red-800" : "bg-amber-50 text-amber-950"}`} role="status" data-testid="weigh-status">
      {msg ?? `Đang mất sóng. ${ops.length} số còn giữ trên máy, có sóng app tự gửi. Đừng xoá app.`}
    </p>
  );

  if (chosen) {
    const label = list.indexOf(chosen) + 1;
    return (
      <EditCard
        key={chosen.id}
        w={chosen}
        name={`${unit.toLowerCase()} ${label}`}
        canAdd={mode !== "xe"}
        onClose={() => setEdit(null)}
        onSave={(kg) => {
          push({ op: "sua", id: chosen.id, kg, label });
          setEdit(null);
        }}
        onDrop={() => {
          push({ op: "bo", id: chosen.id, label });
          setEdit(null);
        }}
        onAdd={(kg) => {
          const nextPos = list[label]?.pos ?? chosen.pos + 1;
          push({ op: "them", id: uid(), pos: (chosen.pos + nextPos) / 2, kg, bags: chosen.bags, label: label + 1 });
          setEdit(null);
        }}
      />
    );
  }

  const cell = (w: Weigh, i: number) => (
    <button key={w.id} type="button" onClick={() => setEdit(w.id)} className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-stone-300 bg-white leading-tight" aria-label={`${unit} ${i + 1}, ${kgNum(w.kg)} ký, chạm để sửa`} data-testid="bag">
      <span className="text-sm text-stone-600">{i + 1}</span>
      <b className="text-base">{mode === "bao" ? bagKg(w.kg) : kgNum(w.kg)}</b>
    </button>
  );

  if (view === "bang") {
    const groups = Array.from({ length: Math.ceil(list.length / 10) }, (_, g) => list.slice(g * 10, g * 10 + 10));
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-extrabold text-brand">Bảng cân</h1>
        <p className="text-stone-600">Chạm vào một dòng để xem từng {unit.toLowerCase()}. Chạm vào số để sửa.</p>
        {status}
        {list.length === 0 && <p className="rounded-2xl bg-stone-50 p-4">Chưa cân lần nào.</p>}
        {groups.length > 0 && (
          <div className="card py-1!">
            {groups.map((g, gi) => (
              <details key={gi} className="border-b border-stone-200 last:border-0" data-testid="weigh-group">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-2 font-semibold">
                  {unit} {gi * 10 + 1}{g.length > 1 ? ` tới ${gi * 10 + g.length}` : ""}
                  <b className="text-brand-dark">{kgExact(g.reduce((s, w) => s + w.kg, 0))}</b>
                </summary>
                <div className="grid grid-cols-5 gap-1.5 pb-3">{g.map((w, i) => cell(w, gi * 10 + i))}</div>
              </details>
            ))}
          </div>
        )}
        {list.length > 0 && (
          <section className="card flex flex-col gap-2" data-testid="weigh-sum">
            <Row k={`Cân được, ${mode === "xe" ? `${list.length} xe` : mode === "nhieu" ? `${list.length} lần, ${bagCount} bao` : `${bagCount} bao`}`} v={kgExact(total)} />
            {mode !== "xe" && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-700">{tare ? `${tare} bao trừ 1 ký` : "Không trừ bao"}</span>
                  <span className="flex items-center gap-2">
                    <button type="button" onClick={() => setTareOpen((o) => !o)} aria-expanded={tareOpen} className="min-h-11 rounded-xl bg-stone-100 px-4 font-bold">Đổi</button>
                    <b>{kgExact(deduct)}</b>
                  </span>
                </div>
                {tareOpen && (
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="Trừ bao">
                    {[null, 5, 8, 10, 15, 20].map((n) => (
                      <button key={String(n)} type="button" aria-pressed={tare === n} onClick={() => { setTare(n); setTareOpen(false); }} className={`min-h-12 rounded-2xl border px-2 font-bold ${tare === n ? "border-brand bg-brand text-white" : "border-stone-300 bg-white"}`}>
                        {n ? `${n} bao trừ 1 ký` : "Không trừ"}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            <Row k="Tính tiền" v={kgExact(net)} tone="text-brand-dark" />
            <Row k="Giá một ký" v={formatVND(price)} />
            <Row big k="Tiền hàng" v={formatVND(net * price)} tone="text-brand-dark" />
          </section>
        )}
        {list.length > 0 && (
          <button type="button" disabled={sending} onClick={finish} className="btn-primary">
            <Check aria-hidden className="h-6 w-6" /> {sending ? "Đang gửi..." : hasOther ? `Gửi ${otherName} xác nhận` : "Cân xong, tính tiền"}
          </button>
        )}
        <button type="button" onClick={() => setView("can")} className="btn-soft w-full"><Plus aria-hidden className="h-6 w-6" /> Cân tiếp</button>
        {edits > 0 && <Link href={`/cho/don/${offerId}/bang-can`} className="btn-line">Xem các lần đã sửa ({edits})</Link>}
      </div>
    );
  }

  const start = Math.floor(list.length / 10) * 10;
  const group = list.slice(start);
  const n = list.length + 1;
  const typing = digits === "" ? "" : mode === "bao" ? (digits.length === 1 ? digits : `${digits},_`) : digits;
  const net1 = num(gross) != null && num(empty) != null ? Math.round((num(gross)! - num(empty)!) * 10) / 10 : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-stone-700">Đã cân {mode === "xe" ? `${list.length} xe` : mode === "nhieu" ? `${list.length} lần` : `${list.length} bao`}</p>
          <p className="text-3xl leading-tight font-extrabold text-brand-dark" data-testid="weigh-total">{kgExact(total)}</p>
        </div>
        <button type="button" onClick={() => setView("bang")} className="btn-soft shrink-0"><ClipboardList aria-hidden className="h-6 w-6" /> Xem bảng</button>
      </div>
      {status}
      {ask != null ? (
        <section className="flex flex-col gap-3 rounded-3xl border border-amber-300 bg-amber-50 p-4" role="alertdialog" aria-label="Số lạ" data-testid="odd-bag">
          <div>
            <p className="font-semibold text-stone-700">Bao {n}</p>
            <p className="text-2xl font-extrabold text-brand-dark">{kgExact(ask)}, đúng không?</p>
            <p>Các bao khác từ {kgNum(Math.min(...list.map((w) => w.kg)))} tới {kgNum(Math.max(...list.map((w) => w.kg)))} ký.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setAsk(null)} className="btn-primary px-2!"><Pencil aria-hidden className="h-6 w-6" /> Gõ lại</button>
            <button type="button" onClick={() => addKg(ask, true)} className="btn-soft px-2!"><Check aria-hidden className="h-6 w-6" /> Đúng rồi</button>
          </div>
        </section>
      ) : (
        <>
          {mode !== "xe" && (
            <>
              <p className="flex justify-between font-semibold">
                <span>{unit} {start + 1} tới {start + 10}</span>
                <span className="text-brand-dark">{kgExact(group.reduce((s, w) => s + w.kg, 0))}</span>
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {group.map((w, i) => cell(w, start + i))}
                {Array.from({ length: 10 - group.length }, (_, i) => (
                  <span key={i} className={`flex min-h-14 flex-col items-center justify-center rounded-xl border leading-tight ${i === 0 ? "border-2 border-brand" : "border-stone-200"}`}>
                    <span className="text-sm text-stone-600">{start + group.length + i + 1}</span>
                    <b className="min-h-6 text-base text-brand-dark">{i === 0 ? typing : ""}</b>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <span className="shrink-0 text-lg font-bold">{unit} {n}</span>
                <output className="flex min-h-14 flex-1 items-center justify-center rounded-2xl border-2 border-brand text-3xl font-extrabold text-brand-dark" aria-label="Số đang gõ" data-testid="typing">{typing}</output>
                <span className="font-semibold">ký</span>
              </div>
              {mode === "nhieu" && (
                <label className="flex items-center gap-3 font-semibold">
                  Lần này mấy bao?
                  <input className="input w-24! text-center text-xl font-bold" inputMode="numeric" value={bags} onChange={(e) => setBags(e.target.value.replace(/\D/g, "").slice(0, 3))} />
                </label>
              )}
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Bàn phím số">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
                  <button key={k} type="button" onClick={() => tap(k)} className="min-h-15 touch-manipulation rounded-2xl border border-stone-300 bg-white text-2xl font-bold active:bg-mint">{k}</button>
                ))}
                {mode === "bao" ? (
                  <button type="button" onClick={() => tap("chan")} disabled={!digits} className="min-h-15 touch-manipulation rounded-2xl bg-mint text-lg font-bold text-brand-dark disabled:opacity-60">Chẵn ký</button>
                ) : (
                  <button type="button" onClick={() => tap(",")} aria-label="Dấu phẩy" className="min-h-15 touch-manipulation rounded-2xl bg-stone-100 text-2xl font-bold">,</button>
                )}
                <button type="button" onClick={() => tap("0")} className="min-h-15 touch-manipulation rounded-2xl border border-stone-300 bg-white text-2xl font-bold active:bg-mint">0</button>
                <button type="button" onClick={() => tap("xoa")} className="min-h-15 touch-manipulation rounded-2xl bg-stone-100 text-lg font-bold">Xoá</button>
              </div>
              {mode === "bao" ? (
                <p className="text-stone-600">Gõ 4 3 2 là 43,2 ký, app tự thêm dấu phẩy rồi qua bao kế. Bao 43 ký chẵn thì gõ 4 3 rồi bấm Chẵn ký.</p>
              ) : (
                <button type="button" onClick={() => tap("chan")} disabled={!num(digits)} className="btn-primary"><Plus aria-hidden className="h-6 w-6" /> Thêm lần này</button>
              )}
            </>
          )}
          {mode === "xe" && (
            <section className="card flex flex-col gap-3">
              <h2 className="text-xl font-bold">Xe {n}</h2>
              <label><span className="label">Xe có hàng</span><span className="flex items-center gap-3"><input className="input w-44! text-2xl font-bold" inputMode="decimal" value={gross} onChange={(e) => setGross(e.target.value)} placeholder="5240" /> ký</span></label>
              <label><span className="label">Xe không</span><span className="flex items-center gap-3"><input className="input w-44! text-2xl font-bold" inputMode="decimal" value={empty} onChange={(e) => setEmpty(e.target.value)} placeholder="2100" /> ký</span></label>
              {net1 != null && <p className={`rounded-2xl p-3 ${net1 > 0 ? "bg-mint text-brand-dark" : "bg-red-50 text-red-800"}`}>{net1 > 0 ? <>Hàng nặng <b>{kgExact(net1)}</b></> : "Xe có hàng phải nặng hơn xe không."}</p>}
              <button
                type="button"
                disabled={!(net1 && net1 > 0)}
                className="btn-primary"
                onClick={() => {
                  push({ op: "add", id: uid(), pos: (list.at(-1)?.pos ?? 0) + 1, kg: net1!, bags: 1, gross: num(gross)!, tare: num(empty)! });
                  setGross("");
                  setEmpty("");
                }}
              >
                <Plus aria-hidden className="h-6 w-6" /> Ghi xe này
              </button>
              {list.length > 0 && <div className="grid grid-cols-3 gap-2">{list.map(cell)}</div>}
            </section>
          )}
          {list.length > 0 && <button type="button" onClick={() => setView("bang")} className="btn-soft w-full"><Check aria-hidden className="h-6 w-6" /> Cân xong</button>}
          {list.length === 0 && ops.length === 0 && <button type="button" onClick={() => { modeRef.current = null; setMode(null); setDigits(""); }} className="btn-line w-full">Đổi kiểu cân</button>}
        </>
      )}
    </div>
  );
}

function EditCard({ w, name, canAdd, onClose, onSave, onDrop, onAdd }: { w: Weigh; name: string; canAdd: boolean; onClose: () => void; onSave: (kg: number) => void; onDrop: () => void; onAdd: (kg: number) => void }) {
  const [raw, setRaw] = useState("");
  const [adding, setAdding] = useState(false);
  const v = num(raw);
  return (
    <div className="flex flex-col gap-4" data-testid="edit-bag">
      <h1 className="text-3xl font-extrabold text-brand">{adding ? `Thêm bao sót sau ${name}` : `Sửa ${name}`}</h1>
      <section className="card flex flex-col gap-3">
        <Row k="Đang ghi" v={kgExact(w.kg)} />
        <label className="flex items-center justify-between gap-3">
          <b>{adding ? "Bao sót nặng" : "Sửa thành"}</b>
          <span className="flex items-center gap-3">
            <input autoFocus className="input w-32! text-2xl font-bold" inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={bagKg(w.kg)} /> ký
          </span>
        </label>
        <button type="button" disabled={v == null} onClick={() => (adding ? onAdd(v!) : onSave(v!))} className="btn-primary"><Check aria-hidden className="h-6 w-6" /> {adding ? "Thêm bao này" : "Lưu số mới"}</button>
        {!adding && (
          <div className={`grid gap-2 ${canAdd ? "grid-cols-2" : ""}`}>
            <button type="button" onClick={onDrop} className="btn-soft px-2!"><Trash2 aria-hidden className="h-6 w-6" /> Bỏ {name.split(" ")[0]} này</button>
            {canAdd && <button type="button" onClick={() => { setAdding(true); setRaw(""); }} className="btn-soft px-2!"><Plus aria-hidden className="h-6 w-6" /> Thêm bao sót</button>}
          </div>
        )}
      </section>
      <p className="rounded-2xl bg-mint p-3 text-brand-dark">Số cũ không mất. App ghi lại ai sửa, sửa lúc nào, để hai bên khỏi nhầm.</p>
      <button type="button" onClick={onClose} className="btn-line w-full">Thôi, để như cũ</button>
    </div>
  );
}
