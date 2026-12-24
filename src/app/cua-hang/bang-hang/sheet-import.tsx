"use client";

import { Ico } from "@/components/ico";
import Link from "next/link";
import { useMemo, useState } from "react";
import { isNetworkError, isStaleApp, NETWORK_TEXT, STALE_TEXT } from "@/lib/form-errors";
import { buildXlsx, readSheetFile, SheetError, type SheetData } from "@/lib/sheet";
import { shrinkImage } from "@/lib/shrink-image";
import type { Stock, Supply } from "@/lib/supplies";
import { planSheet, sheetFor, type RowPlan } from "@/lib/supply-sheet";
import { finishImport, importRows, receiveStock, type ImportRow, type StockRow } from "../actions";

type Step =
  | { at: "chon" }
  | { at: "xem"; sheets: SheetData[]; from: string; sheetId: string | null }
  | { at: "gui"; done: number; total: number }
  | { at: "xong"; saved: number; stocked: number; failed: { line: number; title: string; error: string }[] };

const STATES: { key: RowPlan["state"]; label: string; cls: string }[] = [
  { key: "loi", label: "Cần sửa trong bảng", cls: "bg-red-50 text-red-900" },
  { key: "doi", label: "Có thay đổi", cls: "bg-amber-50 text-amber-950" },
  { key: "moi", label: "Món mới", cls: "bg-mint text-brand-dark" },
  { key: "cu", label: "Giữ như cũ", cls: "bg-stone-50 text-stone-800" },
];
const BATCH = 6;

/** Dấu của hình gốc: gửi lại cùng một file thì không tải hình lên lần nữa. */
async function fingerprint(b: Blob) {
  const hash = await crypto.subtle.digest("SHA-256", await b.arrayBuffer());
  return [...new Uint8Array(hash).slice(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const sheetIdOf = (link: string) => link.match(/\/spreadsheets\/d\/(?!e\/)([A-Za-z0-9_-]{20,100})/)?.[1] ?? null;

export function SheetImport({ current, stock, licensed, savedSheet }: { current: Supply[]; stock: Map<string, Stock>; licensed: boolean; savedSheet: string | null }) {
  const [step, setStep] = useState<Step>({ at: "chon" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState(savedSheet ? `https://docs.google.com/spreadsheets/d/${savedSheet}/edit` : "");
  const [soldOut, setSoldOut] = useState(false);
  const [spend, setSpend] = useState(true);
  const [again, setAgain] = useState(false);
  const plan = useMemo(() => (step.at === "xem" ? planSheet(step.sheets, current, stock) : null), [step, current, stock]);

  const read = async (get: () => Promise<Blob & { name?: string }>, from: string, sheetId: string | null) => {
    setBusy(true);
    setError(null);
    try {
      const sheets = await readSheetFile(await get());
      const p = planSheet(sheets, current, stock);
      if (!p) throw new SheetError("Không thấy cột “Tên hàng” trong bảng. Dòng đầu phải là tên các cột như trong bảng mẫu.");
      if (!p.rows.length) throw new SheetError("Bảng chưa có món nào. Bạn điền từ dòng thứ hai trở đi.");
      setSoldOut(false);
      setSpend(true);
      setAgain(false);
      setStep({ at: "xem", sheets, from, sheetId });
    } catch (e) {
      setError(e instanceof SheetError ? e.message : isNetworkError(e) ? NETWORK_TEXT : "Không đọc được bảng này. Bạn lưu lại dạng .xlsx rồi thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const fromGoogle = () => {
    const id = sheetIdOf(link);
    if (!id) return setError("Link chưa đúng. Bạn mở Google Sheet, bấm Chia sẻ, rồi Sao chép đường liên kết.");
    void read(async () => {
      const res = await fetch(`/api/bang-hang/${id}`);
      if (!res.ok) throw new SheetError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Chưa lấy được bảng từ Google.");
      return res.blob();
    }, "Google Sheet", id);
  };

  const download = () => {
    const url = URL.createObjectURL(buildXlsx(sheetFor(current, stock)));
    const a = document.createElement("a");
    a.href = url;
    a.download = current.length ? "bang-hang-cua-toi.xlsx" : "bang-hang-mau.xlsx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const send = async () => {
    if (step.at !== "xem" || !plan) return;
    const { sheetId, from } = step;
    const missing = soldOut ? plan.missing.filter((p) => p.in_stock).map((p) => p.id) : [];
    const rows = plan.rows.filter((r) => r.data);
    const photoOf = new Map(current.map((p) => [p.id, p.photo]));
    const failed: { line: number; title: string; error: string }[] = [];
    const ids = new Map<number, string>();
    const key = crypto.randomUUID();
    setStep({ at: "gui", done: 0, total: rows.length });
    for (let i = 0; i < rows.length; i += BATCH) {
      const part = rows.slice(i, i + BATCH);
      const fail = (line: number, e: string) => failed.push({ line, title: part.find((r) => r.line === line)?.title ?? "", error: e });
      const fd = new FormData();
      const payload: ImportRow[] = [];
      for (const r of part) {
        const item: ImportRow = { line: r.line, id: r.id, data: r.data! };
        if (r.image) {
          try {
            item.tag = await fingerprint(r.image);
            if (!photoOf.get(r.id ?? "")?.includes(item.tag)) fd.set(`photo-${r.line}`, await shrinkImage(new File([r.image], "hinh"), 900, 0.8), "hinh.jpg");
          } catch {
            fail(r.line, "Đã lưu món, nhưng không đọc được hình.");
          }
        }
        payload.push(item);
      }
      fd.set("rows", JSON.stringify(payload));
      try {
        const res = await importRows(fd);
        res.saved.forEach((x) => ids.set(x.line, x.id));
        res.failed.forEach((f) => fail(f.line, f.error));
      } catch (e) {
        const why = isStaleApp(e) ? STALE_TEXT : NETWORK_TEXT;
        rows.slice(i).forEach((r) => failed.push({ line: r.line, title: r.title, error: why }));
        break;
      }
      setStep({ at: "gui", done: Math.min(i + BATCH, rows.length), total: rows.length });
    }
    // Chỉ báo hết hàng khi cả bảng đã lên trọn, để rớt mạng giữa chừng không làm sai
    const whole = ids.size === rows.length;
    await finishImport({ missing: whole ? missing : [], sheet: sheetId }).catch(() => {});
    // Cộng kho một lần sau khi các món đã lưu. Rớt mạng thì gửi lại cùng mã, máy chủ không cộng hai lần
    const moves = rows.flatMap((r): (StockRow & { line: number })[] => {
      const id = ids.get(r.line), add = r.stock && (!r.stock.again || again) ? r.stock.add : 0;
      return id && r.stock && (add > 0 || r.stock.count != null) ? [{ line: r.line, id, add, cost: r.stock.cost, count: r.stock.count }] : [];
    });
    let stocked = 0;
    if (moves.length) {
      const push = () => receiveStock({ key, rows: moves.map(({ id, add, cost, count }) => ({ id, add, cost, count })), note: `Nhập từ ${from}`.slice(0, 120), spend });
      const res = await push().catch(() => push()).catch(() => ({ error: NETWORK_TEXT }));
      if (res.error) moves.forEach((m) => failed.push({ line: m.line, title: rows.find((r) => r.line === m.line)?.title ?? "", error: "Đã lưu món, nhưng chưa cộng vào kho. Gửi lại bảng này." }));
      else stocked = moves.length;
    }
    setStep({ at: "xong", saved: ids.size, stocked, failed });
  };

  if (step.at === "gui") {
    return (
      <div className="card flex flex-col gap-3" role="status">
        <p className="text-xl font-bold">Đang lưu {step.done} trên {step.total} món...</p>
        <div className="h-4 overflow-hidden rounded-full bg-mint"><div className="h-full bg-brand transition-all" style={{ width: `${step.total ? (step.done / step.total) * 100 : 0}%` }} /></div>
        <p>Bạn để màn hình này mở tới khi xong.</p>
      </div>
    );
  }

  if (step.at === "xong") {
    return (
      <div className="flex flex-col gap-4" data-testid="import-done">
        <p className="rounded-2xl bg-mint p-4 text-xl font-bold text-brand-dark" role="status"><Ico e="✅" /> Đã lưu {step.saved} món.{step.stocked > 0 ? ` Đã cập nhật kho ${step.stocked} món.` : ""}</p>
        {step.failed.length > 0 && (
          <div className="rounded-2xl bg-red-50 p-4 text-red-900">
            <b className="text-lg">Có {step.failed.length} dòng cần coi lại</b>
            <ul className="mt-1 flex flex-col gap-1">
              {step.failed.slice(0, 100).map((f, i) => <li key={i}>Dòng {f.line}, {f.title}: {f.error}</li>)}
            </ul>
            <p className="mt-2">Sửa trong bảng rồi gửi lại cả bảng. Món đã lưu không bị đăng trùng.</p>
          </div>
        )}
        <Link href={step.stocked ? "/cua-hang/kho" : "/cua-hang"} className="btn-primary">{step.stocked ? "Xem kho hàng" : "Về cửa hàng"}</Link>
        <button type="button" className="btn-line" onClick={() => setStep({ at: "chon" })}>Gửi bảng khác</button>
      </div>
    );
  }

  if (step.at === "xem" && plan) {
    const good = plan.rows.filter((r) => r.data);
    const drugs = good.filter((r) => r.data!.kind === "thuoc").length;
    const images = good.filter((r) => r.image).length;
    const noImage = good.filter((r) => !r.image && !current.find((p) => p.id === r.id)?.photo).length;
    const repeats = good.filter((r) => r.stock?.again).length;
    const incoming = good.filter((r) => r.stock && r.stock.add > 0 && (!r.stock.again || again));
    const cost = incoming.reduce((s, r) => s + Math.round(r.stock!.add * (r.stock!.cost ?? 0)), 0);
    const noCost = incoming.filter((r) => r.stock!.cost == null).length;
    const stillSelling = plan.missing.filter((p) => p.in_stock).length;
    return (
      <div className="flex flex-col gap-4" data-testid="import-preview">
        <div className="card flex flex-col gap-2">
          <h2 className="text-xl font-bold">Coi lại trước khi lưu</h2>
          <p className="break-words text-stone-700">{step.from}</p>
          <ul className="grid grid-cols-2 gap-2">
            {STATES.map((s) => {
              const n = plan.rows.filter((r) => r.state === s.key).length;
              return n ? <li key={s.key} className={`rounded-2xl p-3 ${s.cls}`} data-testid={`count-${s.key}`}><b className="block text-2xl">{n}</b>{s.label}</li> : null;
            })}
          </ul>
          <p>{images ? `Có ${images} hình trong bảng.` : "Không thấy hình nào trong bảng."}{noImage ? ` ${noImage} món chưa có hình, bạn thêm sau cũng được.` : ""}</p>
        </div>
        {drugs > 0 && !licensed && <p className="rounded-2xl bg-amber-50 p-4 text-amber-950">{drugs} món thuốc sẽ được lưu, nhưng bà con chỉ thấy sau khi giấy bán thuốc của bạn được duyệt.</p>}
        {STATES.map((s) => {
          const rows = plan.rows.filter((r) => r.state === s.key);
          if (!rows.length) return null;
          return (
            <details key={s.key} open={s.key !== "cu" && rows.length <= 60} className="card">
              <summary className="cursor-pointer text-lg font-bold">{s.label} ({rows.length})</summary>
              <ul className="mt-2 flex flex-col">
                {rows.slice(0, 300).map((r) => (
                  <li key={r.line} className="border-t border-stone-200 py-2" data-testid={`row-${r.state}`}>
                    <b className="leading-tight">{r.title}</b> <span className="text-stone-600">dòng {r.line}{r.image ? ", có hình" : ""}</span>
                    {r.notes.map((n) => <span key={n} className={`block ${r.state === "loi" ? "text-red-800" : "text-stone-700"}`}>{n}</span>)}
                    {r.warn && <span className="block font-semibold text-amber-800">{r.warn}</span>}
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
        {repeats > 0 && (
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-amber-50 p-4 text-amber-950" data-testid="stock-again">
            <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-[#007e2f]" checked={again} onChange={(e) => setAgain(e.target.checked)} />
            <span><b>{repeats} món có số nhập giống hệt lần trước</b> nên app không cộng vào kho nữa, để khỏi tính hai lần. Đúng là nhập thêm đợt mới thì đánh dấu ô này.</span>
          </label>
        )}
        {incoming.length > 0 && (
          <section className="card flex flex-col gap-2" data-testid="stock-sum">
            <h2 className="text-lg font-bold">Nhập kho {incoming.length} món{cost ? `, hết ${cost.toLocaleString("vi-VN")}đ` : ""}</h2>
            {noCost > 0 && <p className="text-stone-700">{noCost} món chưa có giá nhập nên chưa tính vào tiền nhập.</p>}
            {cost > 0 && (
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-[#007e2f]" checked={spend} onChange={(e) => setSpend(e.target.checked)} />
                <span>Ghi số tiền này vào phần chi của sổ thu chi. Chưa trả tiền cho hãng thì bỏ đánh dấu.</span>
              </label>
            )}
          </section>
        )}
        {stillSelling > 0 && (
          <label className="card flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-[#007e2f]" checked={soldOut} onChange={(e) => setSoldOut(e.target.checked)} />
            <span><b>{stillSelling} món trên app không có trong bảng.</b> Đánh dấu ô này thì các món đó thành Hết hàng. Không đánh dấu thì giữ như cũ.</span>
          </label>
        )}
        {good.length > 0 && <button type="button" className="btn-primary" onClick={() => void send()}>Lưu {good.length} món</button>}
        <button type="button" className="btn-line" onClick={() => setStep({ at: "chon" })}>Chọn bảng khác</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-3">
        <h2 className="text-xl font-bold">1. Tải bảng về điền</h2>
        <p>{current.length ? `Bảng có sẵn ${current.length} món đang đăng. Bạn sửa giá, thêm dòng cho món mới, ghi số vừa nhập ở cột Số lượng nhập.` : "Mỗi dòng một món: nhóm, giá, nhập bao nhiêu. Bảng có trang ví dụ và hướng dẫn."} Hình thì dán ngay vào dòng của món đó.</p>
        <button type="button" className="btn-soft" onClick={download}><Ico e="⬇" /> {current.length ? "Tải bảng hàng của tôi" : "Tải bảng mẫu"}</button>
      </section>
      <section className="card flex flex-col gap-3">
        <h2 className="text-xl font-bold">2. Gửi bảng lên</h2>
        <label className={`btn-primary cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
          <Ico e="⬆" /> {busy ? "Đang đọc bảng..." : "Chọn file Excel"}
          <input type="file" className="sr-only" accept=".xlsx,.xlsm,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" disabled={busy} data-testid="sheet-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void read(async () => f, f.name, null);
            }} />
        </label>
        <details open={!!savedSheet}>
          <summary className="cursor-pointer py-2 text-lg font-semibold text-brand">Hoặc lấy từ Google Sheet</summary>
          <div className="mt-1 flex flex-col gap-2">
            <label className="label" htmlFor="sheet-link">Link bảng</label>
            <input id="sheet-link" className="input" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://docs.google.com/spreadsheets/..." />
            <p className="text-stone-700">Trong Google Sheet bấm Chia sẻ, chọn “Bất kỳ ai có đường liên kết”. App nhớ link này, lần sau sửa bảng xong chỉ cần vào đây bấm lấy lại.</p>
            <button type="button" className="btn-soft" disabled={busy || !link.trim()} onClick={fromGoogle}>{busy ? "Đang lấy..." : "Lấy bảng mới nhất"}</button>
          </div>
        </details>
        {error && <p className="font-semibold text-red-700" role="alert">{error}</p>}
      </section>
      <p className="text-stone-600">Bảng riêng của cửa hàng cũng dùng được, miễn dòng tên cột có “Tên hàng”, “Nhóm hàng”, “Giá bán”, “Tồn kho”. App cho coi lại trước, chưa lưu gì khi bạn chưa bấm Lưu.</p>
    </div>
  );
}
