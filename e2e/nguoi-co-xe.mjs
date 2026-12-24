// Người có xe: chọn vai trò, khai xe, Tin xóm có chuyến đang cần xe, Lịch chở 3 ngày tới (ngày trống thì gợi ý chuyến),
// gọi, ghi giá đã chốt, chủ hàng báo chưa đúng rồi bấm đúng, chuyến nhận ngoài app, giao xong ghi xăng + người phụ,
// chuyến chưa trả tiền không tính vào Thu, lịch tháng, việc 6 giờ chiều nhắc mai chở, quyền (RLS).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const CRON = process.env.CRON_SECRET ?? "test-cron-secret";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB}`, { input: q }).toString().trim();
const as = (uid, q) =>
  execSync(`psql -qAt ${DB} 2>&1 || true`, { input: `set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${q}` }).toString().trim().split("\n").slice(1).join("\n");
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${v ? "" : x}`);
const errs = [];
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"] });
  // Chrome không đầu treo hộp thoại "mở ứng dụng gọi": chặn việc mở trình gọi, nút Gọi vẫn chạy như thường
  await c.addInitScript(() => addEventListener("click", (e) => e.target.closest?.("a[href^='tel:'], a[href*='zalo.me']") && e.preventDefault()));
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
  await p.waitForURL(/trang-chu|chon-vai-tro|ho-so/);
  return p;
}
const vis = (p, s, o) => p.locator(`${s}:visible`, o);
const seen = (l) => l.first().waitFor().then(() => true, () => false);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(200)) if (f()) return true; return false; };
// Chụp trọn trang: đưa menu dưới về cuối trang để không che giữa hình
const shot = async (p, n) => {
  await p.addStyleTag({ content: "nav[aria-label='Menu chính'] { position: static !important }" });
  await p.screenshot({ path: `${SHOT}xe-${n}.png`, fullPage: true });
};
const btn = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const link = (p, name) => p.getByRole("link", { name, exact: typeof name === "string" }).filter({ visible: true }).first();

const pf = await session("0901000001");
const ph = await session("0987654321");
const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const F = id("84901000001"), H = id("84987654321"), X = id("84900000002");
const ALL = `'${F}','${H}'`;
const cols = "role, full_name, commune, district, lat, lng, haul_on, haul_vehicle, haul_capacity_kg, haul_radius_km, haul_helper, haul_permit, haul_trip_count";
const saved = sql(`select json_agg(row_to_json(p)) from (select id, ${cols} from profiles where id in (${ALL})) p`);
const clean = () =>
  sql(`delete from haul_trips where owner_id in (${ALL});
       delete from own_trips where owner_id in (${ALL});
       delete from own_jobs where owner_id in (${ALL});
       delete from work_times where user_id in (${ALL});
       delete from money_entries where owner_id in (${ALL});
       delete from contacts where from_id='${H}' and trip_id is not null;
       delete from notifications where user_id in (${ALL}) and (kind like 'haul%' or kind in ('trip_tomorrow','ask_call','call'));`);
clean();
sql(`update profiles set role='farmer', full_name='Cô Tư Lành', commune='Phú Hòa', district='Thoại Sơn', lat=10.30, lng=105.30, haul_on=false where id='${F}';
     update profiles set role='worker', full_name='Anh Tư Ba Gác', commune='Phú Hòa', district='Thoại Sơn', lat=10.31, lng=105.29, haul_on=false, haul_vehicle=null, haul_capacity_kg=null, haul_trip_count=0 where id='${H}';`);
const VN = "(now() at time zone 'Asia/Ho_Chi_Minh')::date";
const post = (goods, kg, plus, price) => JSON.parse(as(F, `select post_haul_trip(null, '${goods}', ${kg}, 'Ấp Hòa Tây, Phú Hòa', 'Vựa Ba Tâm, Vọng Thê', ${VN} + ${plus}, 'Buổi sáng', true, false, ${price}, null);`)).id;
const A = post("Lúa OM18", 1200, 1, 500000);
const C = post("Bắp nếp", 800, 3, "null");

try {
  // 1. Chọn vai trò Người có xe
  await ph.goto(BASE + "/chon-vai-tro");
  await ph.getByText("Người có xe", { exact: true }).filter({ visible: true }).click();
  await ph.waitForURL(/ho-so|xe-cua-toi|xe-cho/);
  await vis(ph, "h1").first().waitFor();
  await shot(ph, "01-ho-so");
  ok("Chọn vai trò là bật nhận chở", sql(`select role||'|'||haul_on from profiles where id='${H}'`) === "hauler|true", sql(`select role||'|'||haul_on from profiles where id='${H}'`));
  await ph.goto(BASE + "/xe-cho/xe-cua-toi");
  await vis(ph, "label", { hasText: "Ba gác máy" }).click();
  await vis(ph, "input[name=capacity]").fill("1,5 tấn");
  await vis(ph, "input[name=radius]").fill("25");
  await btn(ph, /Lưu xe của tôi/).click();
  ok("Khai xe", await until(() => sql(`select haul_vehicle||'|'||haul_capacity_kg from profiles where id='${H}'`) === "xe_ba_gac|1500"));
  await ph.goto(BASE + "/trang-chu");
  ok("Menu có Chuyến và Lịch chở", (await seen(vis(ph, "nav[aria-label='Menu chính'] a[href='/xe-cho']"))) && (await vis(ph, "nav[aria-label='Menu chính'] a[href='/lich-cho']").count()) === 1);
  ok("Tin xóm có chuyến đang cần xe", await seen(vis(ph, "[data-testid=trip-suggestions] [data-testid=trip-card]", { hasText: "lúa OM18" })));
  await shot(ph, "02-tin-xom");
  await ph.goto(BASE + "/xe-cho");
  ok("Chuyến cần xe, chỉ có Gọi và Zalo", (await seen(vis(ph, "[data-testid=trip-card]", { hasText: "lúa OM18" }))) && (await vis(ph, "[data-testid=trip-card]").first().getByRole("button").count()) === 0);
  await shot(ph, "03-chuyen-can-xe");

  // 2. Lịch chở: mai trống thì gợi ý, gọi thử ở đó
  await ph.goto(BASE + "/lich-cho");
  ok("Ngày trống ghi rõ chưa có chuyến", await seen(vis(ph, "[data-testid=empty-day]", { hasText: "Ngày mai bạn đang rảnh" })));
  const sug = vis(ph, "[data-testid=trip-suggestions] [data-testid=trip-card]", { hasText: "lúa OM18" });
  ok("Gợi ý chuyến đang cần xe đúng ngày", await seen(sug));
  await shot(ph, "04-lich-trong");
  await sug.locator("a[href^='tel:']").first().click();
  ok("Gọi xong hỏi nhận chở chưa", await until(() => sql(`select count(*) from contacts where from_id='${H}' and trip_id='${A}'`) === "1"));
  await ph.goto(BASE + "/lich-cho");
  ok("Đã gọi thì vào lịch, ghi chưa chốt", await seen(vis(ph, "[data-testid=haul-entry][data-state=open]", { hasText: "Cô Tư Lành" })));
  await ph.goto(BASE + "/trang-chu");
  ok("Tin xóm còn hỏi", await seen(vis(ph, "[data-testid=pending-calls]", { hasText: "Nhận chở chưa?" })));
  await vis(ph, "[data-testid=pending-calls]").getByRole("link", { name: /Nhận rồi/ }).click();
  await ph.waitForURL(/\/ghi/);
  await vis(ph, "input[name=price]").fill("550");
  await btn(ph, "Sáng").click();
  await vis(ph, "[data-testid=slot-start]").selectOption({ label: "6 giờ sáng" });
  await vis(ph, "[data-testid=slot-dur]").selectOption({ label: "3 tiếng" });
  await shot(ph, "05-ghi-gia-cho");
  await btn(ph, "Ghi vào lịch chở").click();
  await ph.waitForURL(/lich-cho/);
  ok("Lịch ghi chờ chủ hàng", await seen(vis(ph, "[data-testid=haul-entry][data-state=wait]", { hasText: "550.000đ" })));

  ok("Chủ hàng thấy giờ tới lấy", sql(`select trip_time from haul_bids where trip_id='${A}'`) === "6 giờ sáng");

  // 2b. Chuyến thứ hai cùng ngày: báo trùng ngay lúc ghi
  const tomorrow = sql(`select ${VN} + 1`);
  await ph.goto(`${BASE}/lich-cho/ghi?ngay=${tomorrow}`);
  await vis(ph, "input[name=goods]").fill("Dừa 500 trái");
  await vis(ph, "input[name=who]").fill("Dì Sáu");
  await btn(ph, "Sáng").click();
  await vis(ph, "[data-testid=slot-start]").selectOption({ label: "8 giờ sáng" });
  await vis(ph, "[data-testid=slot-dur]").selectOption({ label: "2 tiếng" });
  ok("Chưa ghi đã báo trùng giờ", await seen(vis(ph, "[data-testid=day-check][data-level=clash]", { hasText: "9 giờ sáng mới xong" })));
  await shot(ph, "11-ghi-trung-gio");
  await btn(ph, "Ghi vào lịch chở").click();
  await ph.waitForURL(/lich-cho\?ngay/);
  ok("Lịch chở báo trùng giờ", await seen(vis(ph, "[data-testid=day-check][data-level=clash]")));
  await shot(ph, "12-lich-trung-gio");
  await ph.goto(`${BASE}/lich-cho/thang?ngay=${tomorrow}`);
  ok("Lịch tháng ghi trùng giờ", await seen(vis(ph, "[data-testid=month] a[aria-label*='2 chuyến, trùng giờ']")));
  await shot(ph, "13-thang-trung-gio");
  sql(`delete from own_trips where owner_id='${H}'`);

  // 3. Chủ hàng: chưa đúng, rồi đúng
  await pf.goto(BASE + "/trang-chu");
  ok("Tin xóm chủ hàng nhắc xác nhận xe", await seen(vis(pf, "[data-testid=deal-todo]", { hasText: "Có xe ghi là đã nhận chở" })));
  await pf.goto(`${BASE}/xe-cho/${A}`);
  await vis(pf, "[data-testid=confirm-trip]").waitFor();
  await shot(pf, "06-chu-hang-xac-nhan");
  await btn(pf, /Chưa đúng/).click();
  ok("Chưa đúng thì người có xe ghi lại", await until(() => sql(`select claimed_at is null from haul_bids where trip_id='${A}'`) === "t"));
  await ph.goto(`${BASE}/xe-cho/${A}/ghi`);
  await vis(ph, "input[name=price]").fill("520");
  await btn(ph, "Trả sau").click();
  await btn(ph, "Ghi vào lịch chở").click();
  await ph.waitForURL(/lich-cho/);
  await pf.reload();
  await vis(pf, "[data-testid=confirm-trip]", { hasText: "520.000đ" }).waitFor();
  await btn(pf, "Đúng rồi").click();
  ok("Chuyến đã chốt", await until(() => sql(`select status||'|'||agreed_price||'|'||pay_later from haul_trips where id='${A}'`) === "booked|520000|true"));

  // 4. Chuyến nhận ngoài app
  await ph.goto(BASE + "/lich-cho");
  ok("Lịch: đã chốt", await seen(vis(ph, "[data-testid=haul-entry][data-state=booked]", { hasText: "520.000đ" })));
  await shot(ph, "07-lich-cho");
  await link(ph, /Ghi chuyến nhận ngoài app/).click();
  await ph.waitForURL(/lich-cho\/ghi/);
  await vis(ph, "input[name=goods]").fill("Phân bón 20 bao");
  await btn(ph, /^Hôm nay/).click();
  await vis(ph, "input[name=amount]").fill("300");
  await vis(ph, "input[name=who]").fill("Chú Tám");
  await btn(ph, "Ghi vào lịch chở").click();
  ok("Ghi chuyến ngoài app", await until(() => sql(`select amount||'|'||who from own_trips where owner_id='${H}'`) === "300000|Chú Tám"));
  const OT = sql(`select id from own_trips where owner_id='${H}'`);
  ok("Người khác không thấy chuyến riêng", as(X, `select count(*) from own_trips where owner_id='${H}'`) === "0");
  await ph.goto(BASE + "/lich-cho/thang");
  await ph.locator("main h1:visible, h1:visible").first().waitFor();
  await shot(ph, "08-lich-thang");
  const res = await (await fetch(BASE + "/api/cron/chieu", { headers: { authorization: `Bearer ${CRON}` } })).json();
  ok("6 giờ chiều nhắc mai chở", Number(sql(`select count(*) from notifications where user_id='${H}' and kind='trip_tomorrow' and title ilike '%mai%'`)) >= 1, JSON.stringify(res) + sql(`select kind, title from notifications where user_id='${H}'`));

  // 5. Giao xong: chuyến riêng nhận đủ, chuyến trên app chưa trả
  await ph.goto(`${BASE}/lich-cho/xong?rieng=${OT}`);
  await btn(ph, "Nhận đủ rồi").click();
  await vis(ph, "input[name=fuel]").fill("60");
  await vis(ph, "input[name=helper]").fill("100");
  ok("Tính lời chuyến", (await vis(ph, "[data-testid=trip-profit]").innerText()).includes("140.000đ"), await vis(ph, "[data-testid=trip-profit]").innerText());
  await shot(ph, "09-giao-xong");
  await btn(ph, "Ghi vào sổ").click();
  ok("Lưu tiền chuyến riêng", await until(() => sql(`select fuel||'|'||helper||'|'||(done_at is not null)||'|'||(paid_at is not null) from own_trips where id='${OT}'`) === "60000|100000|true|true"));
  await ph.goto(`${BASE}/lich-cho/xong?chuyen=${A}`);
  await btn(ph, "Chưa trả").click();
  await vis(ph, "input[name=fuel]").fill("80");
  await btn(ph, "Ghi vào sổ").click();
  ok("Chuyến trên app xong", await until(() => sql(`select status from haul_trips where id='${A}'`) === "done"));
  ok("Tiền chở vào phần chi của chủ hàng", sql(`select amount from money_entries where owner_id='${F}' and kind='xe_cho'`) === "520000");
  ok("Chủ hàng không thấy tiền xăng", as(F, "select count(*) from haul_books") === "0");
  sql(`update haul_trips set trip_date=${VN} where id='${A}'`); // cuối tháng thì "ngày mai" rơi qua tháng sau
  await ph.goto(BASE + "/thu-chi");
  await ph.waitForURL(/lich-cho\/thu-chi/);
  const txt = async () => (await vis(ph, "[data-testid=ledger-sum]").innerText()).replace(/\s+/g, " ");
  await vis(ph, "[data-testid=ledger-sum]").waitFor();
  ok("Chưa trả thì chưa tính vào Thu", (await txt()).includes("Thu 300 ngàn") && (await vis(ph, "[data-testid=trips-owed]").innerText()).includes("520.000đ"), await txt());
  await shot(ph, "10-thu-chi-cho-hang");
  await btn(ph, "Đã nhận tiền").click();
  ok("Nhận tiền rồi thì vào Thu", await seen(vis(ph, "[data-testid=ledger-sum]", { hasText: "820 ngàn" })), await txt());
  await ph.goto(BASE + "/cuoc-goi");
  ok("Đã gọi: ghi đã nhận chở", await seen(vis(ph, "[data-testid=call-row]", { hasText: "Đã nhận chở" })));

  // 6. Chuyến khác vẫn mở, trang Tôi
  ok("Chuyến khác vẫn còn", sql(`select status from haul_trips where id='${C}'`) === "open");
  await ph.goto(BASE + "/ho-so");
  await shot(ph, "11-toi");
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Kịch bản chạy hết", false, e.message.split("\n").slice(0, 4).join(" / ") + " " + (e.stack.match(/nguoi-co-xe\.mjs:(\d+)/g) ?? []).join(","));
  await ph.screenshot({ path: "/tmp/fail-h.png", fullPage: true });
  await pf.screenshot({ path: "/tmp/fail-f.png", fullPage: true });
} finally {
  if (!process.env.KEEP) clean();
  sql(`update profiles p set (${cols}) = (select ${cols.split(", ").map((c) => "r." + c).join(", ")} from json_populate_recordset(null::profiles, $j$${saved}$j$) r where r.id = p.id) where p.id in (${ALL})`);
  await b.close();
}
console.log(R.join("\n"));
const fails = R.filter((r) => r.startsWith("FAIL")).length;
console.log(`\n${R.length - fails}/${R.length} passed`);
process.exit(fails ? 1 : 0);
