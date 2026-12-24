import { shrinkImage } from "./shrink-image";

export type Scan = { text: string; lines: string[] };

/**
 * Đọc chữ trên ảnh nhãn thuốc, chạy ngay trên máy người dùng: ảnh không gửi đi đâu.
 * Lần đầu tải bộ đọc chữ (khoảng 3 MB), lần sau máy đã lưu sẵn.
 */
export async function scanLabel(file: File, onProgress?: (pct: number) => void): Promise<Scan> {
  const [{ createWorker, OEM, PSM }, image] = await Promise.all([import("tesseract.js"), shrinkImage(file, 1600, 0.92)]);
  const worker = await createWorker("vie", OEM.LSTM_ONLY, {
    workerPath: "/doc-chu/worker.min.js",
    corePath: "/doc-chu",
    langPath: "/doc-chu",
    workerBlobURL: false,
    logger: (m) => m.status === "recognizing text" && onProgress?.(Math.round(m.progress * 100)),
  });
  try {
    // Chữ trên gói nằm rải rác, nhiều cỡ: tìm từng cụm chữ thay vì đọc như trang sách
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
    const lines = (data.blocks ?? [])
      .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
      .filter((l) => l.confidence > 60 && /[\p{L}]{3,}/u.test(l.text))
      .map((l) => ({ text: l.text.trim().replace(/\s+/g, " ").slice(0, 40), h: l.bbox.y1 - l.bbox.y0 }))
      .sort((a, b) => b.h - a.h)
      .map((l) => l.text);
    return { text: data.text, lines: [...new Set(lines)].slice(0, 4) };
  } finally {
    await worker.terminate();
  }
}
