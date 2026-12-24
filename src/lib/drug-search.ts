import { norm, PESTS } from "./pests";
import { BANNED, DRUGS, type Drug } from "./thuoc";

/**
 * Tìm thuốc theo cách bà con gõ: đúng tên trên gói, gõ sai vài chữ, gõ theo tiếng đọc ("chét", "bim", "tin súp pơ"),
 * tên hoạt chất, hoặc tên sâu bệnh ("rầy nâu"). Và nhận thuốc từ chữ máy đọc được trên ảnh nhãn.
 */

/** Tiếng đọc hay gặp mà quy tắc âm bên dưới không tự ra được. Thêm khi nghe bà con gọi khác. */
const SPOKEN: Record<string, string[]> = {
  pymetrozine: ["chet", "chec", "set"],
  dinotefuran: ["o sin", "o shin"],
  buprofezin: ["ap lo", "ap plau", "ap lau"],
  tricyclazole: ["bim", "bem"],
  isoprothiolane: ["phu ji", "phu di", "phu gi oan", "fuji"],
  chlorantraniliprole: ["pre va ton", "re va tong", "pe va ton"],
  emamectin: ["ta si eu", "e ma"],
  hexaconazole: ["an vin", "an vil"],
  validamycin: ["va li", "va li da", "vali"],
  copper: ["co xai", "ko xai", "thuoc dong"],
  niclosamide: ["bay lu", "thuoc oc"],
  metaldehyde: ["pa don", "ba oc"],
  abamectin: ["ri gan", "a ba"],
  spinetoram: ["ra di an", "ra dian"],
  azoxystrobin: ["a mi ta", "a mit ta"],
  difenoconazole: ["xi co", "so co", "sco"],
  "difeno-propi": ["tin su po", "tiu su po", "tin sup pe", "tin"],
  mancozeb: ["di than", "dai than", "man co"],
  metalaxyl: ["ri do min", "ri do"],
  fosetyl: ["a li et", "a li"],
  bt: ["xen ta ri", "bt"],
  spinosad: ["xuc xet", "sac xet", "suc set"],
  "dau-khoang": ["dau", "en pray", "sk"],
  "methyl-eugenol": ["vi du bon", "bay ruoi", "thuoc ruoi"],
};

/** Bỏ dấu, bỏ khoảng trắng và dấu nối. */
export const fold = (s: string) => norm(s).replace(/đ/g, "d").replace(/[^a-z0-9]/g, "");

/** Quy chữ về âm gần nhau: "phu" = "fu", "xì co" = "si ko", "ss" = "s". */
export function sound(s: string) {
  return fold(s)
    .replace(/ph/g, "f")
    .replace(/th/g, "t")
    .replace(/sh|x|z/g, "s")
    .replace(/ch/g, "C")
    .replace(/ck|qu|[cq]/g, "k")
    .toLowerCase()
    .replace(/w/g, "u")
    .replace(/y/g, "i")
    .replace(/j|gi/g, "d")
    .replace(/(.)\1+/g, "$1");
}

/** Số chữ phải sửa để a thành b. */
export function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** "Tilt Super 300EC" → "Tilt Super": bỏ hàm lượng, dạng thuốc ở cuối. */
export const brandName = (d: Pick<Drug, "brand">) => d.brand.replace(/\s+[\d.]+\s*[A-Z]*$/, "").replace(/\s+M-45.*$/, "");

/** Sâu bệnh mà thuốc này trị, theo sổ tay. */
export const treats = (d: Drug) => [...new Set(PESTS.filter((p) => (p.actives ?? []).some((a) => norm(a) === norm(d.active))).map((p) => p.name))];

const INDEX = DRUGS.map((d) => ({
  key: d.key,
  names: [brandName(d), d.brand, d.active, ...d.active.split(/\s*[+(]\s*/), ...(SPOKEN[d.key] ?? [])].map((n) => ({ fold: fold(n), sound: sound(n) })).filter((n) => n.fold),
  pests: treats(d).map(fold),
}));

/** Khoá các thuốc khớp chữ đang gõ, khớp nhất trước. Chưa gõ gì thì trả về rỗng. */
export function searchDrugs(query: string, limit = 6): string[] {
  const q = fold(query);
  if (!q) return [];
  const qs = sound(query);
  const score = (e: (typeof INDEX)[number]) => {
    let best = 0;
    for (const n of e.names) {
      if (n.fold === q) return 100;
      if (n.fold.startsWith(q)) best = Math.max(best, 90);
      else if (n.sound === qs) best = Math.max(best, 85);
      else if (qs.length >= 2 && n.sound.startsWith(qs)) best = Math.max(best, 75);
      else if (q.length >= 3 && n.fold.includes(q)) best = Math.max(best, 60);
      if (qs.length >= 4) {
        // Gõ sai vài chữ, kể cả khi mới gõ nửa tên
        const d = Math.min(distance(qs, n.sound), n.sound.length > qs.length ? distance(qs, n.sound.slice(0, qs.length)) : 99);
        if (d <= (qs.length >= 7 ? 2 : 1)) best = Math.max(best, 55 - d * 5);
      }
    }
    if (q.length >= 3 && e.pests.some((p) => p.includes(q))) best = Math.max(best, 40);
    return best;
  };
  return INDEX.map((e) => ({ key: e.key, s: score(e) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.key);
}

/** Tên có nằm trong chuỗi chữ máy đọc không, cho phép đọc sai chừng 1/6 số chữ. */
function inText(words: string[], name: string) {
  const n = fold(name);
  if (n.length < 4) return false;
  const slack = n.length >= 6 ? Math.floor(n.length / 6) : 0;
  for (let i = 0; i < words.length; i++) {
    let joined = "";
    for (let k = i; k < Math.min(words.length, i + 4); k++) {
      joined += words[k];
      if (joined.length > n.length + slack) break;
      if (joined.length >= n.length - slack && distance(joined, n) <= slack) return true;
    }
  }
  // Tên dài bị dính vào chữ bên cạnh ("chatOypermethrin"): tìm trong cả dòng chữ liền nhau
  return n.length >= 9 && within(words.join(""), n) <= Math.floor(n.length / 8);
}

/** Số chữ phải sửa ít nhất để `n` khớp với một đoạn nào đó trong `text`. */
function within(text: string, n: string) {
  let prev = Array.from({ length: n.length + 1 }, (_, i) => i);
  let best = n.length;
  for (const ch of text) {
    const row = [0];
    for (let j = 1; j <= n.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (ch === n[j - 1] ? 0 : 1));
    best = Math.min(best, row[n.length]);
    prev = row;
  }
  return best;
}

/** Hoạt chất viết trên nhãn khác với tên trong danh mục của app. */
const LABEL_ACTIVES: Record<string, string[][]> = {
  copper: [["copper"]],
  bt: [["bacillus thuringiensis"]],
  "dau-khoang": [["petroleum"], ["dau khoang"], ["mineral oil"]],
  "methyl-eugenol": [["methyl eugenol"]],
  emamectin: [["emamectin"]],
  "difeno-propi": [["difenoconazole", "propiconazole"]],
  fosetyl: [["fosetyl"]],
};

/**
 * Hoạt chất hay gặp ngoài danh mục của app, chỉ để nhận ra tên trên nhãn khi máy đọc sai vài chữ.
 * Có tên ở đây không có nghĩa là được phép dùng, và app chưa có hướng dẫn cho các chất này.
 */
const OTHER_ACTIVES = [
  "Cypermethrin", "Alpha-cypermethrin", "Lambda-cyhalothrin", "Permethrin", "Deltamethrin", "Fenvalerate", "Etofenprox", "Fenpropathrin", "Bifenthrin",
  "Imidacloprid", "Thiamethoxam", "Acetamiprid", "Clothianidin", "Thiacloprid", "Nitenpyram", "Sulfoxaflor", "Triflumezopyrim", "Flonicamid", "Fenobucarb", "Isoprocarb",
  "Cartap", "Dimethoate", "Profenofos", "Quinalphos", "Diazinon", "Phenthoate", "Indoxacarb", "Flubendiamide", "Cyantraniliprole", "Chlorfenapyr", "Lufenuron", "Chlorfluazuron",
  "Diafenthiuron", "Pyridaben", "Propargite", "Fenpyroximate", "Hexythiazox", "Spirotetramat", "Spiromesifen", "Spirodiclofen", "Matrine", "Azadirachtin", "Rotenone",
  "Propineb", "Chlorothalonil", "Tebuconazole", "Trifloxystrobin", "Pyraclostrobin", "Kresoxim-methyl", "Cymoxanil", "Dimethomorph", "Mandipropamid", "Iprodione", "Thiophanate-methyl",
  "Kasugamycin", "Ningnanmycin", "Streptomycin", "Oxytetracycline", "Bismerthiazol", "Oxolinic acid", "Fenoxanil", "Iprobenfos", "Edifenphos", "Pencycuron", "Flusilazole", "Cyproconazole",
  "Pretilachlor", "Butachlor", "Bispyribac-sodium", "Pyrazosulfuron", "Penoxsulam", "Quinclorac", "Cyhalofop", "Fenoxaprop", "Glufosinate", "Metolachlor", "Atrazine", "Paclobutrazol", "Gibberellic",
];

export type LabelRead = {
  /** Thuốc trong danh mục, khớp nhất trước. */
  matches: { key: string; by: "ten" | "hoat-chat" }[];
  /** Số ngày cách ly in trên nhãn, nếu đọc được. */
  phi: number | null;
  /** Hoạt chất đã cấm có trên nhãn. */
  banned: string | null;
  /** Hoạt chất đọc được nhưng app chưa có hướng dẫn. */
  other: string | null;
};

/** Từ chữ máy đọc trên nhãn, tìm ra thuốc trong danh mục, ngày cách ly và chất cấm. */
export function readLabel(text: string): LabelRead {
  const words = norm(text).replace(/đ/g, "d").split(/[^a-z0-9]+/).filter(Boolean);
  const byName: LabelRead["matches"] = [], byActive: LabelRead["matches"] = [];
  for (const d of DRUGS) {
    if (inText(words, brandName(d))) byName.push({ key: d.key, by: "ten" });
    else if ((LABEL_ACTIVES[d.key] ?? [[d.active]]).some((all) => all.every((a) => inText(words, a)))) byActive.push({ key: d.key, by: "hoat-chat" });
  }
  let matches = [...byName, ...byActive];
  // Nhãn thuốc hai hoạt chất: đã khớp loại phối hợp thì bỏ loại đơn
  if (matches.some((m) => m.key === "difeno-propi")) matches = matches.filter((m) => m.key !== "difenoconazole");
  // Thuốc có tên Ridomil chứa cả Mancozeb
  if (matches.some((m) => m.key === "metalaxyl")) matches = matches.filter((m) => m.key !== "mancozeb");
  const flat = words.join(" ");
  const m = flat.match(/cach l[yi][a-z ]{0,30}?(\d{1,2}) ?ng/);
  return { matches, phi: m ? Number(m[1]) : null, banned: bannedIn(text), other: matches.length ? null : otherActive(words) };
}

/** Hoạt chất ngoài danh mục có trên nhãn: tên khớp dài nhất ("Alpha-cypermethrin" trước "Cypermethrin"). */
const otherActive = (words: string[]) => OTHER_ACTIVES.filter((a) => inText(words, a)).sort((a, b) => b.length - a.length)[0] ?? null;

/** Chất cấm có trong tên hoặc chữ trên nhãn. */
export function bannedIn(text: string) {
  const words = norm(text).split(/[^a-z0-9]+/).filter(Boolean);
  return BANNED.find((b) => (b === "2,4-D" ? /\b2[ ,.]?4[ -]?d\b/.test(norm(text)) : inText(words, b.split(" ")[0]))) ?? null;
}
