// Chép bộ đọc chữ trên ảnh (Tesseract, chạy ngay trên điện thoại) từ node_modules sang public/doc-chu trước khi build,
// để app không phải tải từ máy chủ khác. Thư mục này không đưa vào git.
import { copyFileSync, mkdirSync } from "node:fs";

const out = "public/doc-chu";
mkdirSync(out, { recursive: true });
copyFileSync("node_modules/tesseract.js/dist/worker.min.js", `${out}/worker.min.js`);
for (const v of ["", "-simd", "-relaxedsimd"]) copyFileSync(`node_modules/tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${out}/tesseract-core${v}-lstm.wasm.js`);
copyFileSync("node_modules/@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz", `${out}/vie.traineddata.gz`);
