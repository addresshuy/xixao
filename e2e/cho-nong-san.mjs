// Chợ theo nông sản + luồng thương lái (migration 0027):
// thẻ theo từng loại (giá TB 7 ngày, lên/xuống, số tin), trang 1 loại (tab Đang bán / Sắp thu / Cần mua),
// thương lái theo dõi loại, xem vườn sắp thu (chủ ruộng bật), hỏi giữ hàng → báo chủ ruộng, tin cần mua điền sẵn loại.
// Cần 0912345678 = chủ ruộng, 0900000002 = thương lái (như market.mjs).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const asUser = (uid, q) =>
  execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"] });
  c.setDefaultTimeout(10000);
  await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (r) => r.abort());
  const p = await c.newPage();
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
  await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true });
  process.exit(1);
});

const fid = sql("select id from profiles where phone='84912345678'");
const bid = sql("select id from profiles where phone='84900000002'");
const other = sql("select id from profiles where phone='84987654321'");
// Giữ vị trí cũ để trả lại cuối bài (bộ khác như price.mjs dựa vào)
const before = sql(`select id||'|'||coalesce(lat::text,'null')||'|'||coalesce(lng::text,'null')||'|'||coalesce(district,'')||'|'||coalesce(commune,'') from profiles where id in ('${fid}','${bid}')`).split("\n");
// Vị trí: cùng vùng Phong Điền, cách nhau vài km
sql(`update profiles set role='farmer', lat=10.031, lng=105.781, district='Phong Điền', commune='Tân Phú', is_banned=false where id='${fid}'`);
sql(`update profiles set role='buyer', lat=10.035, lng=105.785, district='Phong Điền', buy_crops='{}', buy_radius_km=30, is_banned=false where id='${bid}'`);
sql("delete from produce_offers; delete from produce_listings; delete from buy_requests");
sql(`delete from price_reports where author_id in ('${fid}','${bid}','${other}')`);
sql(`delete from notifications where user_id in ('${fid}','${bid}') and kind in ('harvest_interest','new_listing','new_request')`);
sql(`delete from plots where owner_id='${fid}' and name like 'test-cho%'`);

// Dữ liệu: 2 tin bán xoài + 1 tin sầu riêng (Loại khác), 1 tin cần mua xoài, giá báo tuần này + tuần trước
const L = (crop, label, price, kg) =>
  sql(`insert into produce_listings (owner_id, crop, crop_label, quantity_kg, price_per_kg, ready_from, commune, district, lat, lng) values ('${fid}', '${crop}', '${label}', ${kg}, ${price}, current_date, 'Tân Phú', 'Phong Điền', 10.031, 105.781) returning id`).split("\n")[0];
L("xoai", "Xoài", 19000, 800);
L("xoai", "Xoài", 18000, 1200);
L("khac", "Sầu riêng", 62000, 300);
sql(`insert into buy_requests (buyer_id, crop, crop_label, quantity_kg, price_min, price_max, need_from, frequency, commune, district, lat, lng) values ('${other}', 'xoai', 'Xoài', 3000, 18000, 19500, current_date, 'hang_tuan', 'Tân Phú', 'Phong Điền', 10.032, 105.782)`);
// Giá báo (bỏ trigger giới hạn bằng cách ghi thẳng): tuần trước 17.000, tuần này 18.500
sql(`insert into price_reports (author_id, crop, price_per_kg, report_date, commune, district, lat, lng, updated_at) values
  ('${fid}', 'xoai', 17000, current_date - 9, 'Tân Phú', 'Phong Điền', 10.031, 105.781, now() - interval '9 days'),
  ('${bid}', 'xoai', 18500, current_date - 1, 'Tân Phú', 'Phong Điền', 10.035, 105.785, now() - interval '1 day'),
  ('${other}', 'xoai', 18500, current_date, 'Tân Phú', 'Phong Điền', 10.032, 105.782, now())`);
// Vườn xoài sắp thu (chưa bật cho xem)
const PLOT = sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date, lat, lng, expected_kg) values ('${fid}', 'test-cho vườn xoài', 'xoai', 4, 'cong', current_date - 100, current_date + 11, 10.031, 105.781, 2000) returning id`).split("\n")[0];

// 1. Chủ ruộng: chợ theo nông sản
const F = await session("0912345678"); cur = F;
await F.goto(BASE + "/cho");
const xoai = F.locator("[data-testid=crop-card]").filter({ hasText: "Xoài" });
ok("Thẻ Xoài có giá TB", await seen(xoai.getByText("18.500đ")));
ok("Thẻ Xoài có tăng so tuần trước", await seen(xoai.getByText(/▲ \d+%/)));
ok("Thẻ Xoài: 0 tin bán của chính mình, 1 người cần mua", await seen(xoai.getByText("0 tin đang bán · 1 người cần mua")));
await F.screenshot({ path: SHOT + "80-cho-theo-nong-san.png", fullPage: true });
ok("Tìm theo tên", await (async () => {
  await F.locator("input[name=q]:visible").fill("xoai");
  await F.getByRole("button", { name: "Tìm" }).click();
  await F.waitForURL(/q=xoai/);
  return (await F.locator("[data-testid=crop-card]:visible").count()) === 1 && (await seen(F.locator("[data-testid=crop-card]:visible").filter({ hasText: "Xoài" })));
})());
await F.goto(BASE + "/cho?loai=xoai");
await F.waitForURL(/\/cho\/loai\/xoai/);
ok("Đường dẫn cũ ?loai= chuyển sang trang loại", true);
await F.locator("nav[aria-label=Xem]:visible").first().waitFor();
// Tab Sắp thu chỉ cho thương lái (và quản trị: 0912345678 là quản trị trong bộ test)
const admin = sql(`select is_admin from profiles where id='${fid}'`) === "t";
ok("Tab Sắp thu chỉ thương lái / quản trị", (await F.locator("nav[aria-label=Xem]:visible a", { hasText: "Sắp thu" }).count()) === (admin ? 1 : 0));
await F.getByRole("link", { name: /Cần mua \(1\)/ }).click();
ok("Tab Cần mua có tin", await seen(F.getByText("Cần mua Xoài")));
// Bật cho thương lái thấy ngày thu
await F.goto(BASE + `/ruong-cua-toi/${PLOT}`);
const share = F.locator("[data-testid=share-harvest]");
ok("Thửa có nút cho thương lái thấy ngày thu", await seen(share.getByText("Cho thương lái thấy ngày thu?")));
await share.screenshot({ path: SHOT + "83a-nut-sap-thu.png" });
await share.getByRole("button", { name: "Bật cho thương lái xem" }).click();
ok("Đã bật", await seen(share.getByText("Thương lái đang thấy ngày thu")));
await share.screenshot({ path: SHOT + "83-nut-sap-thu.png" });
ok("DB share_harvest", sql(`select share_harvest from plots where id='${PLOT}'`) === "t");
ok("Người không phải thương lái không xem được vườn sắp thu", asUser(other, "select public.upcoming_harvests('xoai')").endsWith("[]"));

// 2. Thương lái: tìm hàng, theo dõi, sắp thu, hỏi giữ hàng
const B = await session("0900000002"); cur = B;
await B.goto(BASE + "/cho");
ok("Thương lái thấy tiêu đề Tìm hàng", await seen(B.getByRole("heading", { name: "Tìm hàng" })));
const bx = B.locator("[data-testid=crop-card]").filter({ hasText: "Xoài" });
ok("Thương lái thấy 2 tin xoài", await seen(bx.getByText("2 tin đang bán · 1 người cần mua")));
await bx.click();
await B.waitForURL(/\/cho\/loai\/xoai/);
ok("Trang Xoài có giá + so tuần trước", await seen(B.locator("[data-testid=crop-price]").getByText(/Tăng \d+% so với tuần trước/)));
ok("Tab Đang bán 2 tin", (await B.locator("article").count()) === 2);
ok("Giá từng ngày dễ đọc", await seen(B.locator("[data-testid=price-days]").getByText(/Giá lên 1.500đ\/ký/)));
await B.getByRole("button", { name: "☆ Theo dõi" }).click();
ok("Đang theo dõi", await seen(B.getByRole("button", { name: "⭐ Đã theo dõi" })));
ok("buy_crops có xoài", sql(`select array_to_string(buy_crops, ',') from profiles where id='${bid}'`) === "xoai");
await B.screenshot({ path: SHOT + "81-cho-xoai.png", fullPage: true });
await B.getByRole("link", { name: /Sắp thu \(1\)/ }).click();
const h = B.locator("[data-testid=harvests] article");
ok("Thấy vườn sắp thu", await seen(h.getByText("Chú Tư")) && (await seen(h.getByText("(còn 11 ngày)"))) && (await seen(h.getByText("Ước 2 tấn"))));
ok("Có nút gọi chủ vườn", await seen(h.locator("a[href^='tel:']")));
await h.getByRole("button", { name: "🤝 Hỏi giữ hàng" }).click();
ok("Đã hỏi giữ hàng", await seen(B.getByText("Đã báo chủ vườn. Họ sẽ gọi lại cho bạn.")));
ok("Báo chủ ruộng", sql(`select count(*) from notifications where user_id='${fid}' and kind='harvest_interest' and url='/nguoi/${bid}'`) === "1");
ok("Hỏi lần 2 không báo trùng", asUser(bid, `select public.harvest_interest('${PLOT}')`).endsWith("already"));
await B.screenshot({ path: SHOT + "82-sap-thu.png", fullPage: true });
// Lọc hàng theo dõi
await B.goto(BASE + "/cho?theo=1");
ok("Lọc hàng theo dõi chỉ còn xoài", (await B.locator("[data-testid=crop-card]").count()) === 1 && (await seen(B.locator("[data-testid=crop-card]").filter({ hasText: "⭐" }))));
// Đăng cần mua điền sẵn loại
await B.goto(BASE + "/cho/loai/sau_rieng");
ok("Sầu riêng (Loại khác) có 1 tin", (await B.locator("article").count()) === 1);
await B.getByRole("link", { name: "Đăng cần mua" }).click();
await B.waitForURL(/can-mua\/moi\?loai=sau_rieng/);
ok("Điền sẵn Loại khác + tên", (await B.locator("input[name=crop][value=khac]").isChecked()) && (await B.locator("input[name=crop_other]").inputValue()) === "Sầu riêng");
await B.goto(BASE + "/cho/can-mua/moi?loai=xoai");
ok("Điền sẵn Xoài", await B.locator("input[name=crop][value=xoai]").isChecked());
// Tắt chia sẻ → không còn thấy
sql(`update plots set share_harvest=false where id='${PLOT}'`);
ok("Tắt thì thương lái không thấy", !asUser(bid, "select public.upcoming_harvests('xoai')").includes(PLOT));
ok("Tắt thì không hỏi được", asUser(bid, `select public.harvest_interest('${PLOT}')`).endsWith("not_open"));

ok("Không lỗi JS", errs.length === 0, errs.join(" | "));
sql(`delete from plots where id='${PLOT}'`);
sql(`update profiles set buy_crops='{}' where id='${bid}'`);
sql(`delete from price_reports where author_id in ('${fid}','${bid}','${other}')`);
sql("delete from produce_listings; delete from buy_requests");
for (const r of before) {
  const [id, lat, lng, district, commune] = r.split("|");
  sql(`update profiles set lat=${lat}, lng=${lng}, district='${district}', commune='${commune}' where id='${id}'`);
}
await b.close();
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
