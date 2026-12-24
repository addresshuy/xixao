/**
 * Lịch âm Việt Nam, tính tại chỗ theo giờ Việt Nam (UTC+7), không cần gọi dịch vụ ngoài.
 * Cách tính: tìm ngày sóc (trăng mới) và trung khí theo công thức thiên văn của Jean Meeus,
 * tháng 11 âm là tháng có Đông chí, năm nhuận thì tháng không có trung khí là tháng nhuận (cách của Hồ Ngọc Đức).
 */
export type Lunar = { day: number; month: number; year: number; leap: boolean };

const TZ = 7;
const PI = Math.PI;
const INT = Math.floor;

/** Số ngày Julius của một ngày dương (lịch Gregorius). */
function jdn(d: number, m: number, y: number) {
  const a = INT((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + INT((153 * mm + 2) / 5) + 365 * yy + INT(yy / 4) - INT(yy / 100) + INT(yy / 400) - 32045;
}

/** Ngày (Julius, giờ VN) có trăng mới thứ k kể từ 1/1/1900. */
function newMoonDay(k: number) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let jd = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let c = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  c = c - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  c = c - 0.0004 * Math.sin(dr * 3 * Mpr);
  c = c + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  c = c - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  c = c - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  c = c + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return INT(jd + c - dt + 0.5 + TZ / 24);
}

/** Mặt trời ở cung thứ mấy (0–11) lúc đầu ngày: đổi cung là có trung khí. */
function sunSector(day: number) {
  const T = (day - 0.5 - TZ / 24 - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  const dl = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M) + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + dl) * dr;
  L -= PI * 2 * INT(L / (PI * 2));
  return INT((L / PI) * 6);
}

/** Ngày mùng một tháng 11 âm của năm dương y. */
function month11(y: number) {
  const k = INT((jdn(31, 12, y) - 2415021) / 29.530588853);
  const nm = newMoonDay(k);
  return sunSector(nm) >= 9 ? newMoonDay(k - 1) : nm;
}

function leapOffset(a11: number) {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let i = 1;
  let arc = sunSector(newMoonDay(k + i));
  let last: number;
  do {
    last = arc;
    i++;
    arc = sunSector(newMoonDay(k + i));
  } while (arc !== last && i < 14);
  return i - 1;
}

/** "2026-12-23" → { day: 15, month: 11, ... } */
export function lunarOf(iso: string): Lunar {
  const [y, m, d] = iso.split("-").map(Number);
  const day = jdn(d, m, y);
  const k = INT((day - 2415021.076998695) / 29.530588853);
  let start = newMoonDay(k + 1);
  if (start > day) start = newMoonDay(k);
  let a11 = month11(y);
  let b11 = a11;
  let year: number;
  if (a11 >= start) {
    year = y;
    a11 = month11(y - 1);
  } else {
    year = y + 1;
    b11 = month11(y + 1);
  }
  const diff = INT((start - a11) / 29);
  let leap = false;
  let month = diff + 11;
  if (b11 - a11 > 365) {
    const off = leapOffset(a11);
    if (diff >= off) {
      month = diff + 10;
      leap = diff === off;
    }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) year -= 1;
  return { day: day - start + 1, month, year, leap };
}

/** "15/11 âm" */
export const lunarShort = (iso: string) => {
  const l = lunarOf(iso);
  return `${l.day}/${l.month}${l.leap ? " nhuận" : ""} âm`;
};
