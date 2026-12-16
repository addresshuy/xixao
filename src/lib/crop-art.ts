/**
 * Hình minh hoạ phẳng cho nông sản (vẽ tay bằng SVG, không dùng ảnh ngoài).
 * Mỗi hình 200x200, nền trong suốt, có bóng mờ dưới chân. Không có chữ người dùng nhập.
 *
 * Theo giai đoạn: mới gieo / mới trồng → mầm trên luống đất; đang lớn → cây non của loại đó;
 * ra hoa, gần thu, thu hoạch → nông sản thành phẩm.
 */

const shadow = `<ellipse cx="100" cy="178" rx="62" ry="9" fill="#00000014"/>`;
const wrap = (body: string, label: string) =>
  `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}">${shadow}${body}</svg>`;

/** Lá hình giọt có gân giữa. */
const leaf = (x: number, y: number, len: number, w: number, rot: number, fill: string, vein = "#ffffff66") =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0,0 C${w},-${len * 0.3} ${w * 0.8},-${len * 0.8} 0,-${len} C-${w * 0.8},-${len * 0.8} -${w},-${len * 0.3} 0,0Z" fill="${fill}"/><path d="M0,-2 L0,-${len * 0.85}" stroke="${vein}" stroke-width="2" stroke-linecap="round"/></g>`;

// ---------- thành phẩm ----------
const RICE = (() => {
  // Bó lúa chín: thân vàng buộc dây, bông trĩu hạt cong xuống
  let s = "";
  const stalks = [-26, -16, -6, 4, 14, 24];
  for (const dx of stalks) s += `<path d="M${100 + dx * 0.35},168 Q${100 + dx * 0.5},120 ${100 + dx},70" stroke="#c99a2e" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  s += leaf(84, 140, 70, 9, -28, "#9bbf4a") + leaf(116, 140, 66, 9, 30, "#88b040");
  for (const [k, dx] of stalks.entries()) {
    const x = 100 + dx, y = 70, dir = dx < 0 ? -1 : 1;
    // bông lúa: chuỗi hạt bầu dục dọc đường cong
    for (let g = 0; g < 7; g++) {
      const t = g / 6;
      const gx = x + dir * (t * 22 + t * t * 8);
      const gy = y - 8 + t * 46 - (1 - t) * 6;
      s += `<ellipse cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" rx="4.6" ry="7" fill="${(g + k) % 2 ? "#f2c23a" : "#e8ad22"}" transform="rotate(${dir * (30 + t * 40)} ${gx.toFixed(1)} ${gy.toFixed(1)})"/>`;
    }
  }
  s += `<rect x="86" y="132" width="28" height="11" rx="4" fill="#8b5a2b"/><rect x="86" y="135" width="28" height="3" fill="#a87442"/>`;
  return s;
})();

const CABBAGE =
  // Cải: lớp lá ngoài xanh đậm, trong xanh nhạt, gân trắng
  `<path d="M34,120 C20,80 50,52 80,62 C70,90 70,130 90,170 C60,168 42,150 34,120Z" fill="#4caf45"/>` +
  `<path d="M166,120 C180,80 150,52 120,62 C130,90 130,130 110,170 C140,168 158,150 166,120Z" fill="#43a23c"/>` +
  `<path d="M60,80 C70,40 130,40 140,80 C150,120 130,168 100,170 C70,168 50,120 60,80Z" fill="#8fd16b"/>` +
  `<path d="M74,86 C84,58 118,58 126,86 C132,116 120,150 100,152 C80,150 68,116 74,86Z" fill="#b9e58f"/>` +
  `<path d="M100,170 C96,130 98,96 100,60" stroke="#e8f7da" stroke-width="5" fill="none" stroke-linecap="round"/>` +
  `<path d="M99,120 C88,110 78,104 66,102 M100,100 C110,92 120,88 132,88 M99,140 C112,132 122,128 134,128" stroke="#e8f7da" stroke-width="3" fill="none" stroke-linecap="round"/>` +
  `<path d="M52,110 C46,96 50,82 60,76 M148,110 C154,96 150,82 140,76" stroke="#ffffff55" stroke-width="3" fill="none"/>` +
  `<ellipse cx="100" cy="170" rx="18" ry="6" fill="#6b8f3a"/>`;

const WATER_SPINACH = (() => {
  // Bó rau muống: cọng dài rỗng, lá mũi tên, buộc lạt
  let s = "";
  for (let k = 0; k < 9; k++) {
    const x = 70 + k * 7.5;
    const top = 40 + (k % 3) * 8;
    s += `<path d="M${100 + (k - 4) * 2},170 Q${x},110 ${x + (k - 4) * 3},${top + 20}" stroke="${k % 2 ? "#7cc04f" : "#93cf62"}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    const lx = x + (k - 4) * 3, ly = top + 20;
    s += `<path d="M${lx},${ly} l${-10 + (k % 2) * 4},${-8} l${10},${-22} l${10},${22} z" fill="${k % 2 ? "#3f9b3a" : "#4caf45"}"/>`;
    s += `<path d="M${lx},${ly - 2} l0,-24" stroke="#ffffff55" stroke-width="1.6"/>`;
  }
  s += `<rect x="86" y="132" width="28" height="10" rx="4" fill="#d9a441"/>`;
  return s;
})();

const CORN =
  // Trái bắp: bẹ xanh mở hai bên, hạt vàng xếp hàng, râu nâu
  `<path d="M100,174 C70,160 58,110 70,64 C80,100 86,140 100,174Z" fill="#6cbf4a"/>` +
  `<path d="M100,174 C130,160 142,110 130,64 C120,100 114,140 100,174Z" fill="#58ad3d"/>` +
  `<path d="M100,40 C122,40 128,80 124,120 C120,150 110,166 100,168 C90,166 80,150 76,120 C72,80 78,40 100,40Z" fill="#f2c230"/>` +
  Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 4 }, (_, c) => `<ellipse cx="${86 + c * 9.5}" cy="${54 + r * 14}" rx="4.2" ry="5.6" fill="${(r + c) % 2 ? "#f7d55a" : "#e9b21f"}"/>`).join(""),
  ).join("") +
  `<path d="M96,40 q-6,-14 -14,-18 M100,40 q0,-16 4,-22 M104,40 q8,-12 16,-14" stroke="#9a6a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
  `<path d="M100,174 C84,168 72,150 66,128 C80,140 90,156 100,174Z" fill="#8fd16b"/>`;

const SWEET_POTATO =
  // Khoai lang: 2 củ vỏ tím đỏ, 1 củ cắt lộ ruột vàng
  `<path d="M36,120 C40,92 92,84 128,96 C150,104 160,122 150,138 C140,152 96,156 64,148 C42,142 34,132 36,120Z" fill="#a8434f"/>` +
  `<path d="M52,112 C70,100 110,98 134,108" stroke="#c4606b" stroke-width="5" fill="none" stroke-linecap="round"/>` +
  `<path d="M60,130 q4,3 8,0 M96,140 q4,3 8,0 M120,124 q4,3 8,0" stroke="#7d2f3a" stroke-width="2" fill="none"/>` +
  `<path d="M150,138 q14,6 20,18" stroke="#7d2f3a" stroke-width="3" fill="none" stroke-linecap="round"/>` +
  `<path d="M86,150 C88,130 120,120 144,128 C162,134 170,150 162,162 C154,174 120,176 102,170 C90,166 84,160 86,150Z" fill="#94384a"/>` +
  `<ellipse cx="150" cy="150" rx="16" ry="20" fill="#f3c96a" transform="rotate(-20 150 150)"/>` +
  `<ellipse cx="150" cy="150" rx="10" ry="13" fill="#f7da8c" transform="rotate(-20 150 150)"/>` +
  leaf(62, 96, 34, 12, -40, "#4c9a3f") +
  leaf(74, 92, 30, 11, -5, "#6cc04a");

const MANGO =
  // Xoài cát: 2 trái vàng cam, cuống, lá
  `<path d="M60,90 C40,110 44,160 84,168 C118,174 138,150 132,120 C126,90 86,66 60,90Z" fill="#f6b833"/>` +
  `<path d="M70,98 C58,112 58,138 74,150" stroke="#fbd877" stroke-width="7" fill="none" stroke-linecap="round"/>` +
  `<path d="M118,86 C104,100 104,148 136,162 C164,172 178,146 170,118 C162,92 134,70 118,86Z" fill="#f29a2e"/>` +
  `<path d="M128,94 C118,108 118,132 130,146" stroke="#f8c160" stroke-width="6" fill="none" stroke-linecap="round"/>` +
  `<path d="M100,90 q2,-18 14,-28" stroke="#6b4a26" stroke-width="4" fill="none" stroke-linecap="round"/>` +
  leaf(114, 64, 50, 14, 75, "#3f9b3a") +
  leaf(114, 64, 42, 12, 25, "#4caf45");

const JACKFRUIT = (() => {
  // Mít: trái to xanh vàng, gai sần chấm, cuống
  let s = `<path d="M100,36 C146,36 164,84 160,124 C156,160 130,174 100,174 C70,174 44,160 40,124 C36,84 54,36 100,36Z" fill="#a9c23f"/>`;
  s += `<path d="M64,70 C52,92 52,130 66,152" stroke="#c7d968" stroke-width="10" fill="none" stroke-linecap="round"/>`;
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 7; c++) {
      const x = 58 + c * 14 + (r % 2) * 7, y = 52 + r * 14;
      const dx = (x - 100) / 60, dy = (y - 108) / 68;
      if (dx * dx + dy * dy < 0.9) s += `<path d="M${x - 3},${y + 2} l3,-5 l3,5z" fill="#86a22e"/>`;
    }
  s += `<rect x="95" y="20" width="10" height="20" rx="4" fill="#6b4a26"/>`;
  return s;
})();

// ---------- đang lớn ----------
const SPROUT =
  // Mầm trên luống đất
  `<path d="M30,160 C50,140 150,140 170,160 C150,172 50,172 30,160Z" fill="#a9784a"/>` +
  `<path d="M44,158 C70,148 130,148 156,158" stroke="#8a5d36" stroke-width="3" fill="none"/>` +
  `<path d="M100,152 C100,130 100,118 100,104" stroke="#5aa83a" stroke-width="5" fill="none" stroke-linecap="round"/>` +
  leaf(100, 112, 34, 13, -55, "#7ccf4f") +
  leaf(100, 108, 30, 12, 55, "#6cc04a") +
  `<circle cx="64" cy="154" r="3" fill="#7a4e2a"/><circle cx="138" cy="156" r="3" fill="#7a4e2a"/>`;

const youngRice = (() => {
  // Cây lúa non: bụi lá dài mảnh trên ruộng nước
  let s = `<ellipse cx="100" cy="164" rx="70" ry="14" fill="#9cc7c9"/><ellipse cx="80" cy="160" rx="18" ry="3" fill="#ffffff66"/>`;
  for (let k = -4; k <= 4; k++) s += `<path d="M${100 + k * 2},164 Q${100 + k * 6},110 ${100 + k * 14},${60 + Math.abs(k) * 8}" stroke="${k % 2 ? "#5cb846" : "#7ccf4f"}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  return s;
})();

const youngLeafy = (dark: string, light: string) =>
  `<path d="M34,162 C54,148 146,148 166,162 C146,172 54,172 34,162Z" fill="#a9784a"/>` +
  leaf(100, 160, 70, 22, -40, dark) +
  leaf(100, 160, 78, 24, 0, light) +
  leaf(100, 160, 70, 22, 40, dark);

const youngVine =
  // Dây khoai bò trên luống
  `<path d="M28,162 C50,146 150,146 172,162 C150,174 50,174 28,162Z" fill="#a9784a"/>` +
  `<path d="M40,150 C70,130 120,160 160,136" stroke="#5a9a3a" stroke-width="4" fill="none"/>` +
  [[52, 146, -30], [76, 138, 10], [100, 148, -20], [124, 146, 25], [148, 138, -10]]
    .map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0,0 C-14,-6 -14,-26 0,-30 C14,-26 14,-6 0,0Z" fill="#4c9a3f"/><path d="M0,-2 L0,-24" stroke="#ffffff55" stroke-width="2"/></g>`)
    .join("");

const youngCorn =
  `<path d="M34,164 C54,152 146,152 166,164 C146,174 54,174 34,164Z" fill="#a9784a"/>` +
  `<path d="M100,164 L100,50" stroke="#4c9a3f" stroke-width="7" stroke-linecap="round"/>` +
  `<path d="M100,130 Q70,120 50,136 M100,110 Q132,96 152,114 M100,86 Q72,72 56,84 M100,66 Q124,52 140,60" stroke="#6cc04a" stroke-width="9" fill="none" stroke-linecap="round"/>`;

const youngTree = (fruit: string | null) =>
  `<rect x="92" y="110" width="16" height="62" rx="5" fill="#8b5a2b"/>` +
  `<circle cx="100" cy="86" r="48" fill="#3f9b3a"/><circle cx="74" cy="98" r="30" fill="#4caf45"/><circle cx="126" cy="96" r="30" fill="#4caf45"/><circle cx="100" cy="66" r="28" fill="#5cc152"/>` +
  (fruit ? [[78, 110], [118, 112], [100, 92], [130, 80]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="9" fill="${fruit}"/>`).join("") : "");

/** Giai đoạn vẽ: 0 = mầm, 1 = đang lớn, 2 = thành phẩm. */
export function artStage(stageIndex: number) {
  // STAGES: 0 Chuẩn bị, 1 Trồng, 2 Chăm sóc, 3 Ra hoa trái, 4 Thu hoạch
  return stageIndex <= 1 ? 0 : stageIndex === 2 ? 1 : 2;
}

/** Có hình riêng cho loại cây này không (cây tự thêm thì dùng biểu tượng). */
export const hasCropArt = (crop: string) => ["lua", "cai", "rau_muong", "bap", "khoai_lang", "xoai", "mit"].includes(crop);

/** Hình minh hoạ nông sản theo giai đoạn (0 mầm, 1 đang lớn, 2 thành phẩm). */
export function cropArt(crop: string, stage: number, label: string): string {
  if (stage === 0) return wrap(SPROUT, `${label} mới trồng`);
  if (stage === 1) {
    const young: Record<string, string> = {
      lua: youngRice,
      cai: youngLeafy("#4caf45", "#8fd16b"),
      rau_muong: youngLeafy("#3f9b3a", "#6cc04a"),
      bap: youngCorn,
      khoai_lang: youngVine,
      xoai: youngTree(null),
      mit: youngTree(null),
    };
    return wrap(young[crop] ?? youngLeafy("#4caf45", "#7ccf4f"), `${label} đang lớn`);
  }
  const ripe: Record<string, string> = { lua: RICE, cai: CABBAGE, rau_muong: WATER_SPINACH, bap: CORN, khoai_lang: SWEET_POTATO, xoai: MANGO, mit: JACKFRUIT };
  return wrap(ripe[crop] ?? youngTree("#e2553a"), label);
}
