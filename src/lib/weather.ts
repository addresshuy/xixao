/**
 * Thời tiết hiện tại + 12 giờ tới (Open-Meteo, không cần API key) và lời nhắc cho nhà nông.
 * Lưu ý: gói miễn phí của Open-Meteo chỉ cho dùng phi thương mại; khi app có doanh thu cần gói trả phí.
 */
export type Weather = {
  temp: number;
  code: number;
  precip: number; // mm giờ hiện tại
  gust: number; // km/h
  rainProb12h: number; // % cao nhất trong 12 giờ tới
  rainMm12h: number;
  maxTemp12h: number;
};

export function weatherUrl(lat: number, lng: number) {
  const q = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lng.toFixed(3),
    current: "temperature_2m,precipitation,weather_code,wind_gusts_10m",
    hourly: "precipitation_probability,precipitation,temperature_2m",
    forecast_days: "2",
    timezone: "Asia/Ho_Chi_Minh",
  });
  return `https://api.open-meteo.com/v1/forecast?${q.toString()}`;
}

type OpenMeteo = {
  current: { time: string; temperature_2m: number; precipitation: number; weather_code: number; wind_gusts_10m: number };
  hourly: { time: string[]; precipitation_probability: (number | null)[]; precipitation: (number | null)[]; temperature_2m: (number | null)[] };
};

export function parseOpenMeteo(j: OpenMeteo): Weather {
  const hour = j.current.time.slice(0, 13); // "2026-12-11T14"
  let i = j.hourly.time.findIndex((t) => t.slice(0, 13) >= hour);
  if (i < 0) i = 0;
  const win = <T,>(a: (T | null)[]) => a.slice(i, i + 12).filter((x): x is T => x != null);
  return {
    temp: j.current.temperature_2m,
    code: j.current.weather_code,
    precip: j.current.precipitation ?? 0,
    gust: j.current.wind_gusts_10m ?? 0,
    rainProb12h: Math.max(0, ...win(j.hourly.precipitation_probability)),
    rainMm12h: win(j.hourly.precipitation).reduce((s, x) => s + x, 0),
    maxTemp12h: Math.max(j.current.temperature_2m, ...win(j.hourly.temperature_2m)),
  };
}

/** Mã thời tiết WMO -> chữ + icon dễ hiểu. */
export function describe(code: number): { icon: string; label: string } {
  if (code === 0) return { icon: "☀️", label: "Nắng" };
  if (code <= 2) return { icon: "🌤️", label: "Nắng nhẹ, có mây" };
  if (code === 3) return { icon: "☁️", label: "Nhiều mây" };
  if (code === 45 || code === 48) return { icon: "🌫️", label: "Sương mù" };
  if (code >= 95) return { icon: "⛈️", label: "Mưa giông" };
  if (code >= 80) return { icon: "🌧️", label: "Mưa rào" };
  if (code >= 51) return { icon: "🌦️", label: "Mưa" };
  return { icon: "🌤️", label: "Trời ổn" };
}

const VEG = ["rau_muong", "cai"];
const FRUIT = ["xoai", "mit"];

export type Advice = { tone: "rain" | "hot" | "storm" | "ok"; title: string; tips: string[] };

/** Lời nhắc theo thời tiết và cây đang trồng. sprayDays: số ngày tới các việc phun thuốc chưa làm. */
export function adviceFor(w: Weather, opt: { crops: string[]; sprayDays: number[] }): Advice {
  const veg = opt.crops.some((c) => VEG.includes(c));
  const fruit = opt.crops.some((c) => FRUIT.includes(c));
  const spraySoon = opt.sprayDays.some((d) => d >= -3 && d <= 2);
  const raining = w.precip >= 0.2 || (w.code >= 51 && w.code !== 45 && w.code !== 48);
  const rainSoon = w.rainProb12h >= 60 || w.rainMm12h >= 2;
  const storm = w.code >= 95 || w.gust >= 50;
  const tips: string[] = [];

  if (storm) {
    tips.push("Chằng chống nhà lưới, giàn, mái che. Có sấm sét thì đừng ra đồng.");
    if (veg) tips.push("Che chắn rau màu, khơi rãnh cho nước thoát nhanh.");
    if (spraySoon) tips.push("Hoãn phun thuốc, mưa sẽ rửa trôi thuốc.");
    return { tone: "storm", title: "Có giông, gió mạnh", tips };
  }
  if (raining || rainSoon) {
    if (veg) tips.push("Hôm nay không cần tưới rau.", "Che chắn liếp rau, khơi rãnh thoát nước để rau không bị úng, dập lá.");
    if (spraySoon) tips.push("Hoãn phun thuốc, mưa sẽ rửa trôi thuốc. Phun lại khi trời ráo.");
    if (fruit) tips.push("Sau mưa đi thăm vườn, xem trái rụng, nứt và nấm bệnh.");
    if (tips.length === 0) tips.push("Khơi thông mương rãnh trước khi mưa xuống.");
    return { tone: "rain", title: raining ? "Đang mưa" : `Sắp mưa (khả năng ${w.rainProb12h}%)`, tips };
  }
  if (w.maxTemp12h >= 33) {
    if (veg) tips.push("Nắng nóng: tưới rau sáng sớm trước 8 giờ và chiều mát sau 16 giờ, không tưới giữa trưa.");
    if (fruit) tips.push("Tưới gốc cây ăn trái, phủ rơm giữ ẩm.");
    if (spraySoon) tips.push("Phun thuốc lúc sáng sớm hoặc chiều mát cho thuốc ăn tốt.");
    tips.push("Đội nón, mang đủ nước khi ra đồng.");
    return { tone: "hot", title: `Nắng nóng, tới ${Math.round(w.maxTemp12h)}°C`, tips };
  }
  if (veg) tips.push("Trời ổn: tưới rau một lần vào chiều mát.");
  if (spraySoon) tips.push("Trời khô ráo, hợp để phun thuốc.");
  if (tips.length === 0) tips.push("Trời ổn, thuận lợi để làm đồng.");
  return { tone: "ok", title: "Trời thuận lợi", tips };
}

/** Dự báo mưa 7 ngày (theo ngày), để nhắc nhóm vần công dời lịch. */
export function rainDaysUrl(lat: number, lng: number) {
  const q = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lng.toFixed(3),
    daily: "precipitation_probability_max,precipitation_sum",
    forecast_days: "7",
    timezone: "Asia/Ho_Chi_Minh",
  });
  return `https://api.open-meteo.com/v1/forecast?${q.toString()}`;
}

/** Ngày mưa lớn: khả năng mưa ≥ 70% và ≥ 10 mm. */
export function heavyRainDays(j: { daily?: { time: string[]; precipitation_probability_max: (number | null)[]; precipitation_sum: (number | null)[] } }) {
  const d = j.daily;
  if (!d) return [] as string[];
  return d.time.filter((_, i) => (d.precipitation_probability_max[i] ?? 0) >= 70 && (d.precipitation_sum[i] ?? 0) >= 10);
}
