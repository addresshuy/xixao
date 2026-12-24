export type Scan = { text: string; lines: string[] };

/**
 * Mỗi lượt đọc thấy được một phần chữ khác nhau nên gộp lại (đã so trên ảnh gói bạc, chai tròn thật).
 * `long`: cạnh dài của ảnh; ảnh nhỏ (chụp màn hình, tải trên mạng) thì phóng lên, ảnh máy chụp thì thu lại.
 * `even`: cân lại sáng tối từng vùng nhỏ, ra chữ trên nền màu, chữ trắng, chỗ bóng loáng. `green`: chỉ lấy màu lục, ra chữ đỏ trên nền vàng.
 */
const PASSES = [
  { long: 2600, even: true, green: false },
  { long: 2200, even: false, green: false },
  { long: 2200, even: true, green: true },
];
const MAX_ZOOM = 3.5;

function prepare(img: ImageBitmap, { long, even, green }: (typeof PASSES)[number]): HTMLCanvasElement {
  const k = Math.min(MAX_ZOOM, long / Math.max(img.width, img.height));
  const w = Math.round(img.width * k), h = Math.round(img.height * k);
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff"; // ảnh nền trong suốt
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  const all = ctx.getImageData(0, 0, w, h), px = all.data;
  let one = new Uint8ClampedArray(w * h);
  for (let i = 0, p = 0; i < one.length; i++, p += 4) one[i] = green ? px[p + 1] : 0.3 * px[p] + 0.59 * px[p + 1] + 0.11 * px[p + 2];
  if (even) one = localContrast(one, w, h, Math.round(long / 60));
  for (let i = 0, p = 0; i < one.length; i++, p += 4) px[p] = px[p + 1] = px[p + 2] = one[i];
  ctx.putImageData(all, 0, 0);
  return c;
}

/** Mỗi điểm so với trung bình và độ chênh sáng tối của ô vuông quanh nó (cạnh 2r + 1). */
export function localContrast(px: Uint8ClampedArray, w: number, h: number, r: number) {
  const W = w + 1;
  const sum = new Float64Array(W * (h + 1)), sq = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let a = 0, b = 0;
    for (let x = 0; x < w; x++) {
      const v = px[y * w + x];
      a += v;
      b += v * v;
      sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + a;
      sq[(y + 1) * W + x + 1] = sq[y * W + x + 1] + b;
    }
  }
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r) * W, y1 = Math.min(h, y + r + 1) * W, rows = (y1 - y0) / W;
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), n = rows * (x1 - x0);
      const mean = (sum[y1 + x1] - sum[y0 + x1] - sum[y1 + x0] + sum[y0 + x0]) / n;
      const spread = Math.sqrt(Math.max(0, (sq[y1 + x1] - sq[y0 + x1] - sq[y1 + x0] + sq[y0 + x0]) / n - mean * mean));
      out[y * w + x] = 128 + ((px[y * w + x] - mean) / (spread + 12)) * 70;
    }
  }
  return out;
}

/**
 * Đọc chữ trên ảnh nhãn thuốc, chạy ngay trên máy người dùng: ảnh không gửi đi đâu.
 * Lần đầu tải bộ đọc chữ (khoảng 3 MB), lần sau máy đã lưu sẵn.
 * `enough`: đọc tới đây đã đủ thì thôi, khỏi đọc lượt sau.
 */
export async function scanLabel(file: File, onProgress?: (pct: number) => void, enough?: (text: string) => boolean): Promise<Scan> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const img = await createImageBitmap(file);
  let pass = 0;
  const worker = await createWorker("vie", OEM.LSTM_ONLY, {
    workerPath: "/doc-chu/worker.min.js",
    corePath: "/doc-chu",
    langPath: "/doc-chu",
    workerBlobURL: false,
    logger: (m) => m.status === "recognizing text" && onProgress?.(Math.round(((pass + m.progress) / PASSES.length) * 100)),
  });
  try {
    // Chữ trên gói nằm rải rác, nhiều cỡ: tìm từng cụm chữ thay vì đọc như trang sách
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    let text = "";
    const found: { text: string; h: number }[] = [];
    for (; pass < PASSES.length; pass++) {
      const { data } = await worker.recognize(prepare(img, PASSES[pass]), {}, { text: true, blocks: true });
      text += `${data.text}\n`;
      for (const l of (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)))
        if (l.confidence > 60 && /[\p{L}]{3,}/u.test(l.text)) found.push({ text: l.text.trim().replace(/\s+/g, " ").slice(0, 40), h: l.bbox.y1 - l.bbox.y0 });
      if (enough?.(text)) break;
    }
    const lines = found.sort((a, b) => b.h - a.h).map((l) => l.text);
    return { text, lines: [...new Set(lines)].slice(0, 4) };
  } finally {
    img.close();
    await worker.terminate();
  }
}
