/**
 * Cảnh nông trại miền Tây vẽ bằng SVG, góc nhìn isometric.
 * Hàm thuần (không đụng DOM), dùng được ở server, client và bản demo.
 * Chỉ trả về hình; chữ (tên thửa, số ngày) do HTML vẽ đè lên để luôn đủ to, dễ đọc.
 * Không có chữ người dùng nhập trong SVG, nên chèn trực tiếp được.
 */

export type ScenePlot = {
  id: string;
  crop: string; // khoá trong crops.ts
  progress: number; // 0..100
  harvested: boolean;
};

export type SceneLabel = {
  id: string | null;
  /** Vị trí nhãn (% khung hình), ở góc sau của thửa để không che cây. */
  x: number;
  y: number;
  /** 4 góc thửa (% khung hình) để làm vùng chạm hình thoi. */
  hit: [number, number][];
  slot: number;
};

// Đảo đất: i ∈ [I0, I1], j ∈ [J0, J1]. Thửa chiếm phần lớn đảo để nhìn rõ trên điện thoại.
const I0 = -0.3, I1 = 7.2, J0 = -1.5, J1 = 6.0;
const TW = 100; // bề ngang 1 ô
const TH = 50; // bề dọc 1 ô
const OX = ((J1 - I0) * TW) / 2 + 6; // để góc trái đảo sát mép trái
const OY = 70 - ((I0 + J0) * TH) / 2;
const VW = ((I1 - I0) + (J1 - J0)) * TW / 2 + 12;
const VY = 0;
const VH = ((I1 + J1) - (I0 + J0)) * TH / 2 + 70 + 30;

const iso = (i: number, j: number): [number, number] => [OX + ((i - j) * TW) / 2, OY + ((i + j) * TH) / 2];
const pt = (i: number, j: number) => iso(i, j).map((n) => n.toFixed(1)).join(",");
const quad = (i: number, j: number, w: number, h: number) =>
  [pt(i, j), pt(i + w, j), pt(i + w, j + h), pt(i, j + h)].join(" ");

/** Ô đất có bờ, nhìn 3D: mặt trên + 2 mặt bên. */
function slab(i: number, j: number, w: number, h: number, top: string, side: string, depth = 8) {
  const [ax, ay] = iso(i + w, j);
  const [bx, by] = iso(i + w, j + h);
  const [cx, cy] = iso(i, j + h);
  const d = depth;
  return (
    `<polygon points="${ax},${ay} ${bx},${by} ${bx},${by + d} ${ax},${ay + d}" fill="${side}" opacity=".9"/>` +
    `<polygon points="${cx},${cy} ${bx},${by} ${bx},${by + d} ${cx},${cy + d}" fill="${side}"/>` +
    `<polygon points="${quad(i, j, w, h)}" fill="${top}"/>`
  );
}

// Các ô dành cho thửa (2x2), theo thứ tự lấp đầy
export const SLOTS: [number, number][] = [
  [0.1, 0.3],
  [2.5, 0.3],
  [4.9, 0.3],
  [0.1, 2.65],
  [2.5, 2.65],
  [4.9, 2.65],
];
const PS = 2.1; // cỡ thửa

type Thing = { depth: number; svg: string };

// ---------- các vật đứng ----------
function tree(i: number, j: number, s = 1, fruit: string | null = null): Thing {
  const [x, y] = iso(i, j);
  const f = fruit
    ? [[-9, -34], [8, -40], [2, -26], [-3, -46], [12, -28]]
        .map(([dx, dy]) => `<ellipse cx="${x + dx * s}" cy="${y + dy * s}" rx="${3.4 * s}" ry="${4.4 * s}" fill="${fruit}" stroke="#00000022"/>`)
        .join("")
    : "";
  return {
    depth: i + j,
    svg:
      `<ellipse cx="${x}" cy="${y + 2}" rx="${16 * s}" ry="${7 * s}" fill="#0000001f"/>` +
      `<rect x="${x - 3 * s}" y="${y - 20 * s}" width="${6 * s}" height="${22 * s}" rx="2" fill="#8b5a2b"/>` +
      `<circle cx="${x}" cy="${y - 34 * s}" r="${20 * s}" fill="#3f9b3a"/>` +
      `<circle cx="${x - 9 * s}" cy="${y - 28 * s}" r="${13 * s}" fill="#4caf45"/>` +
      `<circle cx="${x + 7 * s}" cy="${y - 42 * s}" r="${11 * s}" fill="#5cc152"/>` +
      f,
  };
}

function coconut(i: number, j: number, s = 1): Thing {
  const [x, y] = iso(i, j);
  const top = y - 62 * s;
  const lean = 8 * s;
  const fronds = [-150, -115, -70, -30, 10, 160]
    .map((a) => {
      const r = (a * Math.PI) / 180;
      const ex = x + lean + Math.cos(r) * 30 * s;
      const ey = top + Math.sin(r) * 16 * s + 10 * s;
      return `<path d="M${x + lean},${top} Q${(x + lean + ex) / 2},${top - 14 * s} ${ex},${ey}" stroke="#3d8b37" stroke-width="${6 * s}" fill="none" stroke-linecap="round"/>`;
    })
    .join("");
  return {
    depth: i + j,
    svg:
      `<ellipse cx="${x}" cy="${y + 2}" rx="${12 * s}" ry="${5 * s}" fill="#0000001f"/>` +
      `<path d="M${x},${y} Q${x + 2},${y - 30 * s} ${x + lean},${top}" stroke="#a47148" stroke-width="${6 * s}" fill="none" stroke-linecap="round"/>` +
      fronds +
      `<circle cx="${x + lean - 3}" cy="${top + 5}" r="${4 * s}" fill="#7a5a1e"/><circle cx="${x + lean + 4}" cy="${top + 6}" r="${4 * s}" fill="#86651f"/>`,
  };
}

function banana(i: number, j: number): Thing {
  const [x, y] = iso(i, j);
  const leaves = [-60, -20, 25, 65]
    .map((a) => `<ellipse cx="${x + a / 5}" cy="${y - 28}" rx="6" ry="15" fill="#6cc04a" transform="rotate(${a} ${x} ${y - 20})"/>`)
    .join("");
  return {
    depth: i + j,
    svg: `<ellipse cx="${x}" cy="${y + 2}" rx="12" ry="5" fill="#0000001f"/><rect x="${x - 3}" y="${y - 20}" width="6" height="21" rx="3" fill="#7fae4a"/>${leaves}`,
  };
}

/** Chỗ hai bác nông dân (ảnh nhân vật) đứng ở sân. */
const FARMER: [number, number] = [4.55, 0.1];

function house(i: number, j: number): Thing {
  // Nhà miền Tây: tường vàng kem, mái tôn đỏ, hiên trước, cửa sổ xanh
  const w = 1.6;
  const h = 1.3;
  const H = 34; // chiều cao tường
  const [ax, ay] = iso(i, j + h); // góc trái trước
  const [bx, by] = iso(i + w, j + h); // góc giữa trước
  const [cx, cy] = iso(i + w, j); // góc phải
  const [tx, ty] = iso(i, j);
  const roofUp = 30;
  const [mlx, mly] = iso(i, j + h / 2);
  const [mrx, mry] = iso(i + w, j + h / 2);
  return {
    depth: i + w + j + h,
    svg:
      `<polygon points="${ax},${ay} ${bx},${by} ${cx},${cy} ${tx},${ty}" fill="#0000002a" transform="translate(6 6)"/>` +
      // tường trước (trái) và tường hông (phải)
      `<polygon points="${ax},${ay - H} ${bx},${by - H} ${bx},${by} ${ax},${ay}" fill="#f6e3b4"/>` +
      `<polygon points="${bx},${by - H} ${cx},${cy - H} ${cx},${cy} ${bx},${by}" fill="#e7c98a"/>` +
      // cửa chính và cửa sổ
      `<polygon points="${(ax * 0.55 + bx * 0.45).toFixed(1)},${(ay * 0.55 + by * 0.45 - 26).toFixed(1)} ${(ax * 0.4 + bx * 0.6).toFixed(1)},${(ay * 0.4 + by * 0.6 - 26).toFixed(1)} ${(ax * 0.4 + bx * 0.6).toFixed(1)},${(ay * 0.4 + by * 0.6).toFixed(1)} ${(ax * 0.55 + bx * 0.45).toFixed(1)},${(ay * 0.55 + by * 0.45).toFixed(1)}" fill="#8b5a2b"/>` +
      `<polygon points="${(ax * 0.85 + bx * 0.15).toFixed(1)},${(ay * 0.85 + by * 0.15 - 24).toFixed(1)} ${(ax * 0.7 + bx * 0.3).toFixed(1)},${(ay * 0.7 + by * 0.3 - 24).toFixed(1)} ${(ax * 0.7 + bx * 0.3).toFixed(1)},${(ay * 0.7 + by * 0.3 - 12).toFixed(1)} ${(ax * 0.85 + bx * 0.15).toFixed(1)},${(ay * 0.85 + by * 0.15 - 12).toFixed(1)}" fill="#2f8f83"/>` +
      `<polygon points="${(bx * 0.6 + cx * 0.4).toFixed(1)},${(by * 0.6 + cy * 0.4 - 24).toFixed(1)} ${(bx * 0.35 + cx * 0.65).toFixed(1)},${(by * 0.35 + cy * 0.65 - 24).toFixed(1)} ${(bx * 0.35 + cx * 0.65).toFixed(1)},${(by * 0.35 + cy * 0.65 - 12).toFixed(1)} ${(bx * 0.6 + cx * 0.4).toFixed(1)},${(by * 0.6 + cy * 0.4 - 12).toFixed(1)}" fill="#2f8f83"/>` +
      // mái: 2 mặt dốc, sống mái chạy theo chiều i
      `<polygon points="${ax - 8},${ay - H + 4} ${bx + 2},${by - H + 6} ${mrx},${mry - H - roofUp} ${mlx - 6},${mly - H - roofUp}" fill="#c2412d"/>` +
      `<polygon points="${bx + 2},${by - H + 6} ${cx + 8},${cy - H + 4} ${mrx + 4},${mry - H - roofUp}" fill="#9f3322"/>` +
      `<polygon points="${tx - 4},${ty - H - 2} ${cx + 8},${cy - H + 4} ${mrx + 4},${mry - H - roofUp} ${mlx - 6},${mly - H - roofUp}" fill="#b23a27"/>` +
      // vân tôn
      [0.2, 0.4, 0.6, 0.8]
        .map((t) => {
          const x1 = ax - 8 + (bx + 2 - ax + 8) * t;
          const y1 = ay - H + 4 + (by - ay + 2) * t;
          const x2 = mlx - 6 + (mrx - mlx + 6) * t;
          const y2 = mly - H - roofUp + (mry - mly) * t;
          return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#a3321f" stroke-width="2"/>`;
        })
        .join(""),
  };
}

function boat(i: number, j: number): Thing {
  const [x, y] = iso(i, j);
  return {
    depth: i + j,
    svg: `<path d="M${x - 26},${y - 4} Q${x},${y + 12} ${x + 26},${y - 14} L${x + 18},${y - 12} Q${x},${y + 2} ${x - 20},${y - 6}Z" fill="#7b4b26"/><path d="M${x - 2},${y - 6} l0,-18 l10,14z" fill="#f3d27a"/>`,
  };
}

function duck(i: number, j: number): Thing {
  const [x, y] = iso(i, j);
  return {
    depth: i + j,
    svg: `<ellipse cx="${x}" cy="${y}" rx="8" ry="5" fill="#fff" stroke="#00000022"/><circle cx="${x + 6}" cy="${y - 6}" r="4" fill="#fff"/><path d="M${x + 9},${y - 6} l5,1 l-5,2z" fill="#f59e0b"/>`,
  };
}

// ---------- cây trong thửa ----------
function stageOf(p: ScenePlot) {
  if (p.harvested) return 4;
  if (p.progress < 8) return 0;
  if (p.progress < 45) return 1;
  if (p.progress < 85) return 2;
  return 3;
}

function plantGlyph(crop: string, stage: number, x: number, y: number): string {
  if (stage === 4) return `<path d="M${x - 3},${y} l1,-5 M${x},${y} l0,-6 M${x + 3},${y} l-1,-5" stroke="#b8a05a" stroke-width="2"/>`; // gốc rạ
  if (stage === 0) return `<circle cx="${x}" cy="${y - 1}" r="1.6" fill="#6b8f3a" opacity=".7"/>`;
  const g = stage === 1 ? "#7ccf4f" : "#3f9b3a";
  switch (crop) {
    case "lua": {
      const h = stage === 1 ? 7 : 13;
      const c = stage === 3 ? "#e8b923" : g;
      const head = stage === 3 ? `<path d="M${x},${y - h} q5,1 6,6" stroke="#d49a12" stroke-width="2.4" fill="none"/>` : "";
      return `<path d="M${x - 4},${y} q2,-${h / 2} 1,-${h} M${x},${y} l0,-${h + 2} M${x + 4},${y} q-2,-${h / 2} -1,-${h}" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round"/>${head}`;
    }
    case "rau_muong":
    case "cai": {
      const r = stage === 1 ? 3 : stage === 2 ? 5 : 6.5;
      const c = crop === "cai" ? (stage === 3 ? "#2e8b3a" : "#5fbf55") : stage === 3 ? "#2f7d32" : "#56b04a";
      return `<ellipse cx="${x}" cy="${y - r}" rx="${r + 1}" ry="${r}" fill="${c}"/><ellipse cx="${x - 1}" cy="${y - r - 1}" rx="${r / 2}" ry="${r / 3}" fill="#ffffff40"/>`;
    }
    case "bap": {
      const h = stage === 1 ? 8 : 22;
      const cob = stage === 3 ? `<ellipse cx="${x + 3}" cy="${y - h * 0.55}" rx="2.4" ry="5" fill="#f2c230"/>` : "";
      const tassel = stage >= 2 ? `<path d="M${x},${y - h} l-3,-5 M${x},${y - h} l3,-5" stroke="#d8b35a" stroke-width="1.6"/>` : "";
      return `<path d="M${x},${y} l0,-${h}" stroke="#3f9b3a" stroke-width="2.4"/><path d="M${x},${y - h * 0.4} q-7,-2 -9,3 M${x},${y - h * 0.7} q7,-2 9,3" stroke="${g}" stroke-width="2.4" fill="none"/>${cob}${tassel}`;
    }
    case "khoai_lang": {
      // Dây khoai bò kín luống, gần thu thì lá ngả vàng và lộ củ tím đỏ
      const r = stage === 1 ? 3.5 : stage === 2 ? 7 : 8;
      const leaf = stage === 3 ? "#7fa83a" : "#4c9a3f";
      const tuber = stage === 3 ? `<ellipse cx="${x + 5}" cy="${y + 1}" rx="4.4" ry="2.6" fill="#a8434f"/>` : "";
      return `${tuber}<path d="M${x - r},${y - 1} q${r},-${r * 1.5} ${r * 2},0" fill="${leaf}"/><path d="M${x - r * 0.6},${y - 3} q${r * 0.6},-${r} ${r * 1.2},0" fill="#6cc04a"/><path d="M${x - r * 1.1},${y + 1} q${r * 0.4},-${r * 0.7} ${r * 0.9},-${r * 0.2}" fill="#5aae45"/>`;
    }
    default: {
      // Cây khác: bụi lá lớn dần, ra trái đỏ khi gần thu hoạch
      const r = stage === 1 ? 3 : stage === 2 ? 5 : 6;
      const fruit = stage === 3 ? `<circle cx="${x - 2}" cy="${y - r - 1}" r="1.8" fill="#e2553a"/><circle cx="${x + 3}" cy="${y - r + 1}" r="1.8" fill="#e2553a"/>` : "";
      return `<ellipse cx="${x}" cy="${y - r}" rx="${r + 1.5}" ry="${r}" fill="${g}"/><ellipse cx="${x - 1}" cy="${y - r - 1.5}" rx="${r / 2}" ry="${r / 3}" fill="#ffffff40"/>${fruit}`;
    }
  }
}

function plotThings(p: ScenePlot, i: number, j: number): { flat: string; things: Thing[] } {
  const stage = stageOf(p);
  const wet = p.crop === "lua" && stage <= 1;
  const soil = wet ? "#9cc7c9" : p.crop === "xoai" || p.crop === "mit" ? "#8fc46a" : "#a9784a";
  // bờ ruộng + mặt ruộng
  let flat = slab(i, j, PS, PS, "#7cb55a", "#5b8a3e", 6);
  const inset = 0.14;
  flat += `<polygon points="${quad(i + inset, j + inset, PS - 2 * inset, PS - 2 * inset)}" fill="${soil}"/>`;
  if (!wet && p.crop !== "xoai" && p.crop !== "mit") {
    // luống đất
    for (let k = 1; k < 5; k++) {
      const v = j + inset + ((PS - 2 * inset) * k) / 5;
      const [x1, y1] = iso(i + inset, v);
      const [x2, y2] = iso(i + PS - inset, v);
      flat += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8a5d36" stroke-width="2" opacity=".55"/>`;
    }
  }
  if (wet) flat += `<polygon points="${quad(i + 0.3, j + 0.3, 0.5, 0.3)}" fill="#ffffff55"/>`;

  const things: Thing[] = [];
  if (p.crop === "xoai" || p.crop === "mit") {
    const fruit = stage >= 2 && stage < 4 ? (p.crop === "xoai" ? (stage === 3 ? "#f6b833" : "#9ccc4a") : "#c3b23a") : null;
    const s = 0.78;
    [[0.5, 0.5], [1.5, 0.5], [0.5, 1.5], [1.5, 1.5]].forEach(([u, v], k) => {
      const t = tree(i + u, j + v, s, fruit);
      things.push({ depth: t.depth, svg: `<g class="xx-tree" style="animation-delay:-${k * 0.9}s">${t.svg}</g>` });
    });
    return { flat, things };
  }
  const n = 6;
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++) {
      const u = i + inset + ((a + 0.5) * (PS - 2 * inset)) / n;
      const v = j + inset + ((b + 0.5) * (PS - 2 * inset)) / n;
      const [x, y] = iso(u, v);
      const g = plantGlyph(p.crop, stage, x, y);
      // Cây đung đưa theo gió, lệch nhịp theo vị trí cho giống làn sóng; gốc rạ đứng yên
      const cls = stage === 0 ? "xx-sprout" : stage === 4 ? "" : stage === 1 ? "xx-sway-s" : "xx-sway";
      things.push({ depth: u + v, svg: cls ? `<g class="${cls}" style="animation-delay:-${((a * 0.37 + b * 0.23) % 3).toFixed(2)}s">${g}</g>` : g });
    }
  return { flat, things };
}

function emptySlot(i: number, j: number) {
  return (
    slab(i, j, PS, PS, "#93c66e", "#6e9f4f", 6) +
    `<polygon points="${quad(i + 0.18, j + 0.18, PS - 0.36, PS - 0.36)}" fill="none" stroke="#ffffffcc" stroke-width="3" stroke-dasharray="10 8"/>`
  );
}

/** Dựng cảnh. `maxSlots` = số ô thửa hiển thị (thửa thật + 1 ô trống "Thêm"). */
export function farmScene(plots: ScenePlot[]): {
  svg: string;
  labels: SceneLabel[];
  viewBox: [number, number];
  /** Chỗ hai bác nông dân đứng (chân), theo % khung hình, và % của 1 đơn vị SVG theo chiều ngang / dọc. */
  farmer: { x: number; y: number; ux: number; uy: number };
} {
  const shown = plots.slice(0, SLOTS.length);
  let flat = "";
  const things: Thing[] = [];

  // đảo đất nền + cỏ
  flat += slab(I0, J0, I1 - I0, J1 - J0, "#8ccf5f", "#8a5d36", 24);
  flat += `<polygon points="${quad(I0, J0, I1 - I0, J1 - J0)}" fill="url(#grass)"/>`;
  // kênh phía trước, có cầu khỉ
  flat += `<polygon points="${quad(I0, 5.05, I1 - I0, J1 - 5.05)}" fill="#4aa7d8"/>`;
  flat += `<polygon points="${quad(I0, 5.2, I1 - I0, 0.25)}" fill="#7cc5ea" opacity=".7"/>`;
  flat += `<polygon points="${quad(4.45, 5.0, 0.4, 1.0)}" fill="#a0703f"/>`;
  for (let k = 0; k < 6; k++) flat += `<polygon points="${quad(4.45, 5.05 + k * 0.16, 0.4, 0.05)}" fill="#7b5230"/>`;
  // đường đất giữa 2 hàng thửa ra tới cầu
  flat += `<polygon points="${quad(4.5, 2.45, 0.3, 2.6)}" fill="#e4cf98"/>`;
  flat += `<polygon points="${quad(I0, 2.42, I1 - I0, 0.2)}" fill="#e4cf98"/>`;
  // sân nhà phía sau
  flat += `<polygon points="${quad(3.9, J0 + 0.1, 3.2, 1.6)}" fill="#e9d9a6"/>`;
  // ao cá góc sau
  {
    const [px, py] = iso(1.2, -0.75);
    flat += `<ellipse cx="${px}" cy="${py}" rx="62" ry="24" fill="#5fb4df" stroke="#3f8fbf" stroke-width="3"/><ellipse cx="${px - 18}" cy="${py - 5}" rx="20" ry="6" fill="#ffffff55"/>`;
  }

  SLOTS.forEach(([i, j], k) => {
    const p = shown[k];
    if (p) {
      const r = plotThings(p, i, j);
      flat += r.flat;
      things.push(...r.things);
    } else if (k === shown.length) {
      flat += emptySlot(i, j);
    }
  });

  things.push(house(5.0, J0 + 0.15));
  things.push(coconut(4.2, -0.6, 0.9), coconut(7.0, -0.3, 1), coconut(-0.2, 4.9, 0.85), coconut(-0.15, -0.2, 0.8));
  things.push(tree(2.9, -1.0, 0.85, "#f6b833"), tree(3.6, -0.6, 0.75, "#f6b833"), tree(-0.1, -1.2, 0.75, null));
  things.push(banana(-0.15, 2.5), banana(7.05, 2.5));
  things.push(duck(0.9, -0.8), duck(1.4, -0.6), duck(1.6, -1.0));
  things.push(boat(1.8, 5.55));

  things.sort((a, b) => a.depth - b.depth);
  const svg =
    `<svg viewBox="0 ${VY} ${VW.toFixed(0)} ${VH.toFixed(0)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cảnh ruộng vườn của bạn">` +
    `<defs><pattern id="grass" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#8ccf5f"/><path d="M3 10 l1 -4 M9 5 l1 -4" stroke="#79bd4f" stroke-width="1.6"/></pattern></defs>` +
    flat +
    things.map((t) => t.svg).join("") +
    `</svg>`;

  // Vị trí nhãn HTML: phía trên giữa mỗi thửa, theo % khung hình
  const labels: SceneLabel[] = [];
  SLOTS.forEach(([i, j], k) => {
    if (k > shown.length) return;
    const pct = ([x, y]: [number, number]): [number, number] => [(x / VW) * 100, ((y - VY) / VH) * 100];
    const [lx, ly] = pct(iso(i + PS / 2, j + PS / 2));
    const hit = [iso(i, j), iso(i + PS, j), iso(i + PS, j + PS), iso(i, j + PS)].map(pct);
    labels.push({ id: shown[k]?.id ?? null, x: lx, y: ly, hit, slot: k });
  });
  const [fx, fy] = iso(...FARMER);
  return { svg, labels, viewBox: [VW, VH], farmer: { x: (fx / VW) * 100, y: ((fy - VY) / VH) * 100, ux: 100 / VW, uy: 100 / VH } };
}

/**
 * Cảnh một thửa riêng (cho dải cuộn ngang ở trang Ruộng): thửa nằm trên bãi cỏ nhỏ,
 * cây vẽ theo giai đoạn, thêm cây dừa, bụi chuối cho có không khí miền Tây. Chỉ có hình, không có chữ.
 */
export function plotScene(p: ScenePlot, seed = 0): string {
  const m = 0.55; // bãi cỏ quanh thửa
  const things: Thing[] = [];
  let flat = slab(-m, -m, PS + 2 * m, PS + 2 * m, "#8ccf5f", "#8a5d36", 16);
  flat += `<polygon points="${quad(-m, -m, PS + 2 * m, PS + 2 * m)}" fill="url(#grass${seed})"/>`;
  // mương nước nhỏ chạy dọc bên trái
  flat += `<polygon points="${quad(-m + 0.08, -m + 0.1, 0.28, PS + 2 * m - 0.2)}" fill="#5fb4df"/>`;
  const r = plotThings(p, 0, 0);
  flat += r.flat;
  things.push(...r.things);
  things.push(coconut(PS + 0.3, -0.25, 0.75));
  // Gà mổ thóc trên bãi cỏ phía trước, lệch nhịp nhau
  things.push(chicken(PS * 0.25, PS + 0.32, seed % 2 ? "#f4e6c8" : "#c9773a", 0));
  things.push(chicken(PS * 0.55, PS + 0.38, "#fff7e8", 1.3));
  if (seed % 3 === 0) things.push(chicken(PS * 0.85, PS + 0.3, "#b5652d", 2.1, true));
  if (seed % 2 === 0) things.push(banana(PS + 0.3, PS * 0.7));
  else things.push(tree(PS + 0.3, PS * 0.75, 0.55, null));
  things.sort((a, b) => a.depth - b.depth);

  const [x0] = iso(-m, PS + m);
  const [x1b] = iso(PS + m, -m);
  const [, y0b] = iso(-m, -m);
  const stage = stageOf(p);
  // Bầu trời: mây trôi, chim bay ngang; lúa chín có chim sẻ sà xuống, cây ra hoa có bướm
  let sky = cloud(x0 + 40, y0b - 52, 1, 0) + cloud(x1b - 90, y0b - 38, 0.8, 7);
  sky += bird(x0, y0b - 60, x1b - x0, 0) + bird(x0, y0b - 45, x1b - x0, 6);
  const [cx, cy] = iso(PS / 2, PS / 2);
  if (stage === 3 && p.crop === "lua") sky += sparrow(cx - 30, cy - 18, 0) + sparrow(cx + 25, cy - 4, 1.6);
  if (stage === 2 || (stage === 3 && p.crop !== "lua")) sky += butterfly(cx - 20, cy - 30, "#f6b833", 0) + butterfly(cx + 30, cy - 10, "#f2f2f2", 2.5);
  // Nước mương lấp lánh
  const [wx0, wy0] = iso(-m + 0.22, -m + 0.3);
  const [wx1, wy1] = iso(-m + 0.22, PS + m - 0.3);
  const shimmer = [0.15, 0.45, 0.75]
    .map((t, k) => `<ellipse class="xx-glint" style="animation-delay:-${k * 0.8}s" cx="${(wx0 + (wx1 - wx0) * t).toFixed(1)}" cy="${(wy0 + (wy1 - wy0) * t).toFixed(1)}" rx="6" ry="1.6" fill="#ffffff"/>`)
    .join("");
  const [x1] = iso(PS + m, -m);
  const [, y0] = iso(-m, -m);
  const [, y1] = iso(PS + m, PS + m);
  const top = y0 - 70;
  const vb = `${(x0 - 4).toFixed(0)} ${top.toFixed(0)} ${(x1 - x0 + 8).toFixed(0)} ${(y1 + 20 - top).toFixed(0)}`;
  return (
    `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">` +
    `<defs><pattern id="grass${seed}" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#8ccf5f"/><path d="M3 10 l1 -4 M9 5 l1 -4" stroke="#79bd4f" stroke-width="1.6"/></pattern></defs>` +
    flat +
    shimmer +
    things.map((t) => t.svg).join("") +
    sky +
    `</svg>`
  );
}

// ---------- con vật, mây (chuyển động bằng CSS trong globals.css, tắt khi máy bật giảm chuyển động) ----------
function chicken(i: number, j: number, color: string, delay: number, flip = false): Thing {
  const [x, y] = iso(i, j);
  const f = flip ? -1 : 1;
  return {
    depth: i + j,
    svg:
      `<g class="xx-walk" style="animation-delay:-${delay}s"><g transform="translate(${x} ${y}) scale(${f} 1)">` +
      `<ellipse cx="0" cy="1" rx="7" ry="2.4" fill="#00000022"/>` +
      `<path d="M-2,0 l-1,4 M2,0 l1,4" stroke="#e0a030" stroke-width="1.4"/>` +
      `<g class="xx-peck" style="animation-delay:-${delay}s">` +
      `<ellipse cx="0" cy="-6" rx="8" ry="6" fill="${color}" stroke="#00000022"/>` +
      `<path d="M-7,-8 q-5,-4 -3,-9 q2,4 4,5z" fill="${color}" stroke="#00000022"/>` +
      `<circle cx="6" cy="-12" r="4" fill="${color}" stroke="#00000022"/>` +
      `<path d="M5,-16 q1,-3 3,-1 q1,-2 2,1z" fill="#d63a2a"/>` +
      `<path d="M10,-12 l4,1 l-4,1.5z" fill="#f0a020"/>` +
      `<circle cx="7.2" cy="-12.6" r=".9" fill="#222"/>` +
      `</g></g></g>`,
  };
}

function cloud(x: number, y: number, s: number, delay: number) {
  return (
    `<g class="xx-cloud" style="animation-delay:-${delay}s" opacity=".9">` +
    `<ellipse cx="${x}" cy="${y}" rx="${22 * s}" ry="${9 * s}" fill="#fff"/>` +
    `<ellipse cx="${x - 14 * s}" cy="${y + 3 * s}" rx="${13 * s}" ry="${7 * s}" fill="#fff"/>` +
    `<ellipse cx="${x + 15 * s}" cy="${y + 3 * s}" rx="${14 * s}" ry="${7 * s}" fill="#fff"/></g>`
  );
}

function bird(x: number, y: number, span: number, delay: number) {
  return (
    `<g class="xx-fly" style="--span:${span.toFixed(0)}px;animation-delay:-${delay}s"><g transform="translate(${x} ${y})">` +
    `<path class="xx-flap" d="M-7,0 q3.5,-5 7,0 q3.5,-5 7,0" stroke="#3b3b3b" stroke-width="1.8" fill="none" stroke-linecap="round"/></g></g>`
  );
}

function sparrow(x: number, y: number, delay: number) {
  return (
    `<g class="xx-hop" style="animation-delay:-${delay}s"><g transform="translate(${x} ${y})">` +
    `<ellipse cx="0" cy="0" rx="5" ry="3.6" fill="#8a5a33"/><circle cx="4" cy="-3" r="2.6" fill="#7a4d2a"/>` +
    `<path d="M6.3,-3 l2.4,.6 l-2.4,.8z" fill="#3b3b3b"/><path d="M-4,-1 l-5,-2 l1,3z" fill="#6b4226"/></g></g>`
  );
}

function butterfly(x: number, y: number, color: string, delay: number) {
  return (
    `<g class="xx-flutter" style="animation-delay:-${delay}s"><g transform="translate(${x} ${y})"><g class="xx-wing">` +
    `<ellipse cx="-3" cy="0" rx="3.4" ry="2.4" fill="${color}" stroke="#00000033"/><ellipse cx="3" cy="0" rx="3.4" ry="2.4" fill="${color}" stroke="#00000033"/>` +
    `<path d="M0,-2 l0,4" stroke="#333" stroke-width="1"/></g></g></g>`
  );
}
