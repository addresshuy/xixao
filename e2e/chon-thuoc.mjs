// Ghi lần phun, chọn thuốc: gõ tên (sai chính tả, theo tiếng đọc, theo tên bệnh), tự ghi thuốc chưa có trong danh sách,
// chụp nhãn cho máy đọc (ảnh nhãn giả lập), chất cấm. Cần 0912345678 = chủ ruộng.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
/** Máy chủ ngoài mà trang gọi tới (bộ đọc chữ phải nằm ngay trong app). */
const foreign = [];
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"] });
  c.setDefaultTimeout(10000);
  await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (r) => r.abort());
  const p = await c.newPage();
  c.on("request", (r) => /jsdelivr|unpkg|projectnaptha/.test(r.url()) && foreign.push(r.url()));
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill(phone);
  await p.locator("input[name=agree]:visible").check();
  await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/chon-vai-tro|ho-so|trang-chu|cho/);
  return p;
}
let cur;
process.on("uncaughtException", async (e) => {
  console.log(R.join("\n"));
  console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url());
  await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
  process.exit(1);
});

const f = (cur = await session("0912345678"));
const fid = sql("select id from profiles where phone='84912345678'");
sql(`update profiles set role='farmer', is_banned=false where id='${fid}'`);
sql(`delete from plots where owner_id='${fid}' and name like 'CT %'`);
const pid = sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date, status) values ('${fid}', 'CT Lúa trước nhà', 'lua', 5, 'cong', current_date - 45, current_date + 50, 'growing') returning id`).split("\n")[0];

// Nhãn thuốc giả lập: nghiêng, thiếu sáng, mờ nhẹ, như chụp bằng điện thoại
const maker = await b.newPage({ viewport: { width: 1200, height: 1500 } });
async function label(name, kind, text, { bg = "#0b6b3a", fg = "#fff", turn = "none", filter = "none" } = {}) {
  await maker.setContent(`<body style="margin:0;background:#8a7a5c;perspective:1400px;filter:${filter}"><div style="margin:120px 160px;width:880px;height:1200px;background:linear-gradient(120deg,${bg},${bg}cc);color:${fg};transform:${turn};font-family:Arial,sans-serif;padding:60px;box-sizing:border-box"><h1 style="font-size:110px;margin:0">${name}</h1><h2 style="font-size:56px">${kind}</h2><div style="height:260px;background:#3a8f3a;border-radius:50%"></div><p style="font-size:38px;line-height:1.5">${text}</p></div></body>`);
  return { name: "nhan.jpg", mimeType: "image/jpeg", buffer: await maker.screenshot({ type: "jpeg", quality: 70 }) };
}
const open = async () => {
  await f.goto(BASE + `/thuoc/ghi?loai=thuoc&thua=${pid}`);
  await f.getByTestId("drug-picker").waitFor();
};
const box = () => f.getByPlaceholder("Gõ tên thuốc");
const firstKey = async () => (await f.locator("[data-testid=drug-list] button").first().getAttribute("data-testid"))?.replace("pick-", "");
const scan = async (img) => {
  await f.locator("[data-testid=drug-picker] input[type=file]").setInputFiles(img);
  await f.locator("[data-testid=scan]", { hasText: /Có phải|chưa có trong danh sách|chưa đọc ra|Chưa đọc được/ }).waitFor({ timeout: 45000 });
  return f.getByTestId("scan").innerText();
};

// 1. Gõ tên: đúng, sai, theo tiếng đọc, theo tên bệnh
await open();
await f.screenshot({ path: SHOT + "ct-1-go-ten.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
for (const [q, want] of [["chess", "pymetrozine"], ["chét", "pymetrozine"], ["bim", "tricyclazole"], ["an vin", "hexaconazole"], ["tin súp pơ", "difeno-propi"], ["prevaton", "chlorantraniliprole"], ["xì co", "difenoconazole"], ["rido min", "metalaxyl"], ["đạo ôn", "tricyclazole"]]) {
  await box().fill(q);
  const got = await firstKey();
  ok(`1 gõ "${q}"`, got === want, got);
}
await box().fill("chét");
await f.screenshot({ path: SHOT + "ct-2-tieng-doc.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
await f.getByTestId("pick-pymetrozine").click();
ok("1 chạm chọn: hiện thông tin thuốc", /Chess 50WG[\s\S]*Pymetrozine[\s\S]*rầy nâu/i.test(await f.getByTestId("drug-picked").innerText()));
ok("1 tự tính số gói và tiền", (await f.locator("input[name=qty]").inputValue()) === "8" && /^\d+000đ$/.test(await f.locator("input[name=cost]").inputValue()));
ok("1 có ngày cách ly", (await f.getByTestId("phi-note").innerText()).includes("Cách ly 7 ngày"));
await f.screenshot({ path: SHOT + "ct-3-da-chon.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });

// 2. Thuốc chưa có trong danh sách: tự ghi tên, bắt buộc ngày cách ly
await f.getByRole("button", { name: "Đổi" }).click();
await box().fill("Hai Lúa Xanh");
await f.getByTestId("own-drug").click();
await f.locator("input[name=qty]").fill("3");
await f.getByRole("button", { name: /^Lưu/ }).click();
ok("2 thiếu ngày cách ly thì báo rõ", await seen(f.getByRole("alert").filter({ hasText: "mấy ngày mới được thu" })));
await f.getByLabel("Phun xong mấy ngày mới được thu?").fill("10");
await f.screenshot({ path: SHOT + "ct-4-tu-ghi.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
await f.getByRole("button", { name: /^Lưu/ }).click();
await f.waitForURL(new RegExp(`ruong-cua-toi/${pid}`));
ok("2 lưu thuốc tự ghi", sql(`select item || '|' || item_label || '|' || unit || '|' || phi_days from plot_inputs where plot_id='${pid}'`) === "khac|Hai Lúa Xanh|gói|10");
await open();
await box().fill("hai lua");
ok("2 lần sau gõ là hiện lại", await seen(f.getByTestId("drug-list").getByText("Hai Lúa Xanh")));

// 3. Chụp nhãn
await open();
let s = await scan(await label("CHESS® 50WG", "THUỐC TRỪ RẦY", "Pymetrozine 500 g/kg<br>Khối lượng tịnh: 15 g<br>Thời gian cách ly: 7 ngày", { turn: "rotateY(18deg) rotate(-4deg)" }));
ok("3 nhãn nghiêng: ra Chess", s.includes("Chess 50WG"), s);
await f.screenshot({ path: SHOT + "ct-5-chup-nhan.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
await f.getByTestId("scan").getByTestId("pick-pymetrozine").click();
ok("3 đúng thuốc, cách ly giống danh mục: không hỏi lại", (await f.locator("input[name=item_phi]").count()) === 0);
await open();
s = await scan(await label("ANVIL® 5SC", "THUỐC TRỪ BỆNH", "Hexaconazole 50 g/l<br>Thời gian cách ly: 14 ngày", { bg: "#123c8c", turn: "rotate(5deg)" }));
await f.getByTestId("scan").getByTestId("pick-hexaconazole").click();
ok("3 nhãn ghi cách ly khác danh mục: theo nhãn", (await f.locator("input[name=item_phi]").inputValue()) === "14" && (await f.getByTestId("phi-note").innerText()).includes("Cách ly 14 ngày"), s);
await open();
s = await scan(await label("TILT SUPER® 300EC", "THUỐC TRỪ BỆNH", "Difenoconazole 150 g/l<br>Propiconazole 150 g/l<br>Thể tích: 100 ml", { bg: "#f7e23b", fg: "#c4001a", turn: "rotate(3deg)", filter: "brightness(.6)" }));
ok("3 nhãn thiếu sáng: ra Tilt Super", s.includes("Tilt Super 300EC") && !s.includes("Score"), s);
s = await scan(await label("SUPERCHECK 720WP", "THUỐC TRỪ BỆNH LÚA", "Hoạt chất: Tricyclazole 720 g/kg<br>Thời gian cách ly: 21 ngày", { bg: "#ffffff", fg: "#006633", turn: "rotateY(-15deg)" }));
ok("3 tên lạ nhưng cùng chất: ra theo hoạt chất", /Thuốc có chất Tricyclazole/.test(s), s);
await f.getByTestId("scan").getByTestId("pick-tricyclazole").click();
ok("3 lấy ngày cách ly trên nhãn", (await f.locator("input[name=item_phi]").inputValue()) === "21");
await f.getByLabel(/Tên ghi trên gói/).fill("Supercheck 720WP");
await f.screenshot({ path: SHOT + "ct-6-cung-chat.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
await f.getByRole("button", { name: /^Lưu/ }).click();
await f.waitForURL(new RegExp(`ruong-cua-toi/${pid}`));
ok("3 nhật ký ghi đúng tên trên gói, không ghi nhầm Beam", sql(`select item_label || '|' || phi_days from plot_inputs where plot_id='${pid}' and item='tricyclazole'`) === "Supercheck 720WP (Tricyclazole)|21");
await open();
s = await scan(await label("CO CHAY 20SL", "THUỐC TRỪ CỎ", "Paraquat 20% w/v", { bg: "#ffffff", fg: "#111111" }));
ok("3 chất cấm: cảnh báo", s.includes("Paraquat") && s.includes("bị cấm"), s);
await f.screenshot({ path: SHOT + "ct-7-chat-cam.png", fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
ok("3 không gọi máy chủ lạ", foreign.length === 0, foreign.join(" "));

ok("không lỗi trang", errs.length === 0, errs.join(" | "));
sql(`delete from plots where id='${pid}'`);
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
await b.close();
process.exit(R.some((r) => r.startsWith("FAIL")) ? 1 : 0);
