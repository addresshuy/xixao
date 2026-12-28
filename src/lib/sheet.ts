/** Đọc và ghi file bảng tính (.xlsx, .csv) ngay trên trình duyệt, kể cả hình dán trong từng dòng. */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type Cell = string;
export type SheetData = { rows: Cell[][]; /** dòng (từ 0) → hình nằm trên dòng đó */ images: Map<number, Blob> };
export class SheetError extends Error {}

const MAX_FILE = 30 * 1024 * 1024;
const MAX_UNZIPPED = 120 * 1024 * 1024;
const MAX_ROWS = 3000;

export async function readSheetFile(file: Blob & { name?: string }): Promise<SheetData[]> {
  if (file.size > MAX_FILE) throw new SheetError("File nặng quá 30 MB. Bạn thu nhỏ hình trong file, hoặc chia làm hai file.");
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] === 0x50 && buf[1] === 0x4b) return readXlsx(buf);
  if (buf[0] === 0xd0 && buf[1] === 0xcf) throw new SheetError("Đây là file Excel đời cũ (.xls) hoặc file có khoá. Bạn mở ra, chọn Lưu thành (Save As), kiểu .xlsx rồi gửi lại.");
  if (/\.(pdf|docx?|jpe?g|png|heic)$/i.test(file.name ?? "") || buf.subarray(0, 4000).includes(0) && !(buf[0] === 0xff && buf[1] === 0xfe)) {
    throw new SheetError("File này không phải bảng tính. Bạn chọn file Excel (.xlsx) hoặc .csv.");
  }
  return [{ rows: readCsv(decode(buf)), images: new Map() }];
}

function decode(buf: Uint8Array) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    throw new SheetError("File .csv bị lỗi dấu tiếng Việt. Bạn lưu lại dạng .xlsx rồi gửi nhé.");
  }
}

export function readCsv(text: string): Cell[][] {
  const first = text.replace(/^\uFEFF/, "");
  const head = first.slice(0, first.indexOf("\n") >>> 0);
  const sep = [";", "\t", ","].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows: Cell[][] = [];
  let row: Cell[] = [], cell = "", quoted = false;
  for (let i = 0; i < first.length && rows.length < MAX_ROWS; i++) {
    const ch = first[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (first[i + 1] === '"') cell += first[++i];
      else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

const els = (n: Document | Element, name: string) => Array.from(n.getElementsByTagNameNS("*", name));
const colIndex = (ref: string) => [...ref.replace(/[^A-Z]/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", bmp: "image/bmp" };

function readXlsx(buf: Uint8Array): SheetData[] {
  let total = 0;
  let zip: Record<string, Uint8Array>;
  try {
    zip = unzipSync(buf, {
      filter: (f) => {
        if (!/^xl\/.*\.(xml|rels|png|jpe?g|webp|gif|bmp)$/i.test(f.name)) return false;
        total += f.originalSize;
        if (total > MAX_UNZIPPED) throw new SheetError("File có nhiều hình nặng quá. Bạn chia làm hai file rồi gửi từng file.");
        return true;
      },
    });
  } catch (e) {
    throw e instanceof SheetError ? e : new SheetError("Không mở được file này. Bạn lưu lại dạng .xlsx rồi thử lại.");
  }
  const xml = (path: string) => (zip[path] ? new DOMParser().parseFromString(strFromU8(zip[path]), "application/xml") : null);
  /** Mã quan hệ → đường dẫn file trong zip. */
  const rels = (path: string) => {
    const i = path.lastIndexOf("/");
    const doc = xml(`${path.slice(0, i)}/_rels${path.slice(i)}.rels`);
    const out = new Map<string, { target: string; type: string }>();
    for (const r of doc ? els(doc, "Relationship") : []) {
      if (r.getAttribute("TargetMode") === "External") continue;
      const t = r.getAttribute("Target") ?? "";
      const parts = t.startsWith("/") ? [] : path.slice(0, i).split("/");
      for (const p of t.split("/")) if (p === "..") parts.pop(); else if (p && p !== ".") parts.push(p);
      out.set(r.getAttribute("Id") ?? "", { target: parts.join("/"), type: r.getAttribute("Type") ?? "" });
    }
    return out;
  };
  const image = (path: string | undefined) => {
    const type = MIME[path?.split(".").pop()?.toLowerCase() ?? ""];
    return path && zip[path] && type ? new Blob([zip[path] as Uint8Array<ArrayBuffer>], { type }) : null;
  };

  const strings = els(xml("xl/sharedStrings.xml") ?? new Document(), "si").map((si) => els(si, "t").filter((t) => t.parentElement?.localName !== "rPh").map((t) => t.textContent ?? "").join(""));
  const cellImages = readCellImages(xml, rels);
  const book = xml("xl/workbook.xml");
  if (!book) throw new SheetError("File này không phải bảng tính Excel.");
  const bookRels = rels("xl/workbook.xml");

  return els(book, "sheet").filter((s) => !s.getAttribute("state")).flatMap((s) => {
    const id = Array.from(s.attributes).find((a) => a.localName === "id" && a.name !== "id")?.value ?? "";
    const path = bookRels.get(id)?.target;
    const doc = path && /worksheets\//.test(path) ? xml(path) : null;
    if (!doc || !path) return [];
    const rows: Cell[][] = [];
    const images = new Map<number, Blob>();
    const heights = new Map<number, number>();
    const base = Number(els(doc, "sheetFormatPr")[0]?.getAttribute("defaultRowHeight")) || 15;
    let r = -1;
    for (const row of els(doc, "row")) {
      r = row.getAttribute("r") ? Number(row.getAttribute("r")) - 1 : r + 1;
      if (r >= MAX_ROWS) break;
      if (row.getAttribute("ht")) heights.set(r, Number(row.getAttribute("ht")));
      const out: Cell[] = [];
      let c = -1;
      for (const cell of els(row, "c")) {
        c = cell.getAttribute("r") ? colIndex(cell.getAttribute("r")!) : c + 1;
        if (c > 200) break;
        const pic = cellImages(Number(cell.getAttribute("vm")));
        if (pic) {
          const img = image(pic);
          if (img && !images.has(r)) images.set(r, img);
          continue;
        }
        const type = cell.getAttribute("t");
        const v = els(cell, "v")[0]?.textContent ?? "";
        const text = type === "s" ? (strings[Number(v)] ?? "") : type === "inlineStr" ? els(cell, "t").map((t) => t.textContent).join("") : type === "e" ? "" : type === "b" ? (v === "1" ? "có" : "không") : type || !v ? v : String(Number(Number(v).toPrecision(15)));
        out[c] = text;
      }
      rows[r] = Array.from(out, (x) => x ?? "");
    }
    // Hình dán nổi trên bảng: thuộc dòng chứa điểm giữa hình
    const EMU = 12700;
    const h = (i: number) => (heights.get(i) ?? base) * EMU;
    for (const rel of rels(path).values()) {
      if (!rel.type.endsWith("/drawing")) continue;
      const draw = xml(rel.target);
      const pics = rels(rel.target);
      for (const a of draw ? els(draw, "pic") : []) {
        const anchor = a.closest("*|twoCellAnchor, *|oneCellAnchor") ?? a.parentElement!;
        const embed = els(a, "blip")[0];
        const rid = embed && Array.from(embed.attributes).find((x) => x.localName === "embed")?.value;
        const img = image(pics.get(rid ?? "")?.target);
        const from = els(anchor, "from")[0], to = els(anchor, "to")[0];
        if (!img || !from) continue;
        const at = (e: Element) => ({ row: Number(els(e, "row")[0]?.textContent), off: Number(els(e, "rowOff")[0]?.textContent) || 0 });
        const start = at(from);
        let height = Number(els(anchor, "ext")[0]?.getAttribute("cy")) || 0;
        if (to) {
          const end = at(to);
          height = end.off - start.off;
          for (let i = start.row; i < end.row && i < MAX_ROWS; i++) height += h(i);
        }
        let row = start.row, rest = start.off + height / 2;
        while (rest > h(row) && row < MAX_ROWS) rest -= h(row++);
        if (!images.has(row)) images.set(row, img);
      }
    }
    return [{ rows: Array.from(rows, (x) => x ?? []), images }];
  });
}

/** Hình "đặt trong ô" của Excel đời mới: ô trỏ qua metadata → richData → file hình. */
function readCellImages(xml: (p: string) => Document | null, rels: (p: string) => Map<string, { target: string }>) {
  const none = () => null;
  const meta = xml("xl/metadata.xml"), values = xml("xl/richData/rdrichvalue.xml"), relDoc = xml("xl/richData/richValueRel.xml");
  if (!meta || !values || !relDoc) return none;
  const byId = rels("xl/richData/richValueRel.xml");
  const files = els(relDoc, "rel").map((r) => byId.get(Array.from(r.attributes).find((a) => a.localName === "id")?.value ?? "")?.target);
  const rich = els(values, "rv").map((rv) => Number(els(rv, "v")[0]?.textContent));
  const future = els(meta, "futureMetadata").filter((f) => f.getAttribute("name") === "XLRICHVALUE").flatMap((f) => els(f, "rvb").map((b) => Number(b.getAttribute("i"))));
  const cells = els(els(meta, "valueMetadata")[0] ?? meta, "bk").map((b) => Number(els(b, "rc")[0]?.getAttribute("v")));
  return (vm: number) => (vm > 0 ? (files[rich[future[cells[vm - 1]]]] ?? null) : null);
}

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colName = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : colName(Math.floor(i / 26) - 1) + colName(i % 26));

export type SheetOut = { name: string; widths: number[]; rows: (string | number | null)[][]; /** cột → danh sách cho chọn */ choices?: Record<number, string[]>; tall?: boolean };

/** Ghi file .xlsx. Dòng đầu là tên cột: in đậm, đứng yên khi cuộn. */
export function buildXlsx(sheets: SheetOut[]): Blob {
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const files: Record<string, Uint8Array> = {};
  const put = (p: string, s: string) => (files[p] = strToU8(head + s));
  sheets.forEach((s, n) => {
    const rows = s.rows.map((r, i) =>
      `<row r="${i + 1}"${i && s.tall ? ' ht="60" customHeight="1"' : ""}>${r.map((v, c) => {
        const ref = `r="${colName(c)}${i + 1}" s="${i ? (typeof v === "number" ? 3 : 2) : 1}"`;
        return v == null || v === "" ? `<c ${ref}/>` : typeof v === "number" ? `<c ${ref}><v>${v}</v></c>` : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
      }).join("")}</row>`).join("");
    const dv = Object.entries(s.choices ?? {}).map(([c, list]) => `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${colName(Number(c))}2:${colName(Number(c))}${MAX_ROWS}"><formula1>"${esc(list.join(","))}"</formula1></dataValidation>`);
    put(`xl/worksheets/sheet${n + 1}.xml`, `<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData>${dv.length ? `<dataValidations count="${dv.length}">${dv.join("")}</dataValidations>` : ""}</worksheet>`);
  });
  put("[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  put("_rels/.rels", `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  put("xl/workbook.xml", `<workbook ${NS} xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  put("xl/_rels/workbook.xml.rels", `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`);
  put("xl/styles.xml", `<styleSheet ${NS}><fonts count="2"><font><sz val="12"/><name val="Arial"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF007E2F"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf xfId="0" numFmtId="3" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs></styleSheet>`);
  return new Blob([zipSync(files) as Uint8Array<ArrayBuffer>], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
