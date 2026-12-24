// Xe chở hàng: đăng bán xong thấy thương lái quanh đây chia Có xe / Chưa có xe, đơn chốt với thương lái chưa có xe
// thì nhắc tìm xe, đăng chuyến điền sẵn từ tin bán, người có xe trong bán kính được báo (ở xa thì không),
// bấm Gọi rồi ghi giá đã chốt, chủ hàng bấm "Đúng rồi", người chưa bật nhận chở không gửi được, xe có phù hiệu hiện trước, chọn xe
// (xe khác được báo), chở xong + chấm sao hai bên, giá tham khảo từ chuyến đã xong, sắp thu hoạch quanh đây,
// hồ sơ xe, huỷ chuyến báo người đã nhận, quyền (RLS), nút ＋ Đăng.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB}`, { input: q }).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];
const as = (uid, q) => sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${q}`).split("\n").pop();

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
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
const seen = (l) => l.waitFor().then(() => true, () => false);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Đăng nhập trước để có hồ sơ, rồi đặt vai trò / vị trí bằng SQL.
const pf = await session("0900000001");
await wait(5000);
const pt = await session("0900000002");
await wait(5000);
const ph = await session("0987654321");
await wait(5000);
const pn = await session("0912345678");
await wait(5000);
const ph2 = await session("0901000001");
const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const F = id("84900000001"); // chủ ruộng
const T = id("84900000002"); // thương lái có xe
const H = id("84987654321"); // người có xe nhận chở (gần)
const N = id("84912345678"); // thương lái chưa có xe
const H2 = id("84901000001"); // người có xe ở xa (Hà Nội)
const ALL = `'${F}','${T}','${H}','${N}','${H2}'`;
const saved = sql(`select json_agg(row_to_json(p)) from (select id, role, full_name, commune, district, lat, lng, vehicles, buy_crops, haul_on, haul_vehicle, haul_permit, haul_radius_km, haul_trip_count, rating_avg, rating_count from profiles where id in (${ALL})) p`);
const clean = () =>
  sql(`delete from haul_trips where owner_id in (${ALL});
       delete from produce_listings where owner_id='${F}' and note='e2e xe-cho';
       delete from plots where owner_id='${F}' and name='e2e xe-cho';
       delete from ratings where from_id in (${ALL}) and trip_id is not null;
       delete from notifications where kind like 'haul%';`);
clean();
sql(`update profiles set role='farmer', full_name='Chú Ba Xe', commune='Phú Hòa', district='Thoại Sơn', lat=10.30, lng=105.30, haul_on=false where id='${F}';
     update profiles set role='buyer', full_name='Vựa Hai Tải', commune='Phú Hòa', district='Thoại Sơn', lat=10.32, lng=105.31, vehicles='{xe_tai}', buy_crops='{}', haul_on=false, buy_radius_km=30 where id='${T}';
     update profiles set role='buyer', full_name='Cô Năm Vựa', commune='Vọng Thê', district='Thoại Sơn', lat=10.28, lng=105.33, vehicles='{}', buy_crops='{lua}', haul_on=false, buy_radius_km=30 where id='${N}';
     update profiles set role='worker', full_name='Anh Tư Ba Gác', commune='Phú Hòa', district='Thoại Sơn', lat=10.31, lng=105.29, haul_on=false, haul_trip_count=0 where id='${H}';
     update profiles set role='worker', full_name='Anh Xa Lắm', commune='Ba Đình', district='Ba Đình', lat=21.03, lng=105.83, haul_on=true, haul_vehicle='xe_tai', haul_permit=false, haul_radius_km=20 where id='${H2}';`);
const L = sql(`insert into produce_listings (owner_id, crop, crop_label, quantity_kg, ready_from, commune, district, lat, lng, note)
               values ('${F}', 'lua', 'Lúa', 1200, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'Phú Hòa', 'Thoại Sơn', 10.301, 105.301, 'e2e xe-cho') returning id`);

try {
  // 1. Hồ sơ xe của người chở
  await ph.goto(BASE + "/xe-cho");
  ok("Chưa bật nhận chở thì mời bật", await seen(vis(ph, "[data-testid=become-hauler]")));
  await ph.goto(BASE + "/xe-cho/xe-cua-toi");
  await vis(ph, "input[name=haul_on]").check();
  await vis(ph, "button", { hasText: "Lưu xe của tôi" }).click();
  ok("Bật mà chưa chọn xe thì nhắc", await seen(vis(ph, "[role=alert]", { hasText: "chọn loại xe" })));
  await vis(ph, "label", { hasText: "Ba gác máy" }).click();
  await vis(ph, "input[name=capacity]").fill("1,5 tấn");
  await vis(ph, "input[name=radius]").fill("25");
  await vis(ph, "input[name=haul_helper]").check();
  await vis(ph, "input[name=haul_permit]").check();
  await vis(ph, "button", { hasText: "Lưu xe của tôi" }).click();
  await vis(ph, "[role=status]").waitFor();
  ok("Lưu hồ sơ xe", sql(`select haul_on || '|' || haul_vehicle || '|' || haul_capacity_kg || '|' || haul_radius_km || '|' || haul_helper || '|' || haul_permit from profiles where id='${H}'`) === "true|xe_ba_gac|1500|25|true|true");

  // 2. Tin bán của chủ ruộng: thương lái quanh đây, có xe / chưa có xe
  await pf.goto(BASE + `/cho/${L}`);
  const sec = vis(pf, "[data-testid=buyers-near]");
  ok("Tin bán có mục thương lái quanh đây", await seen(sec));
  ok("Tab tất cả có cả hai", (await seen(vis(pf, "[data-testid=buyer-row]", { hasText: "Vựa Hai Tải" }))) && (await seen(vis(pf, "[data-testid=buyer-row]", { hasText: "Cô Năm Vựa" }))));
  await vis(pf, "[data-testid=tab-truck]").click();
  await pf.waitForURL(/xe=co/);
  ok("Tab có xe: thương lái có xe", await seen(vis(pf, "[data-testid=buyer-row]", { hasText: "Vựa Hai Tải" })));
  ok("Tab có xe không có thương lái chưa có xe", (await vis(pf, "[data-testid=buyer-row]", { hasText: "Cô Năm Vựa" }).count()) === 0);
  ok("Hiện loại xe", await seen(vis(pf, "[data-testid=buyer-row]", { hasText: "Xe tải" })));
  ok("Có nút gọi thương lái", (await vis(pf, "[data-testid=buyer-row] a[href^='tel:']").count()) >= 1);
  await vis(pf, "[data-testid=tab-no-truck]").click();
  await pf.waitForURL(/xe=khong/);
  ok("Tab chưa có xe: thương lái chưa có xe", await seen(vis(pf, "[data-testid=buyer-row]", { hasText: "Cô Năm Vựa" })));
  ok("Người có xe (không phải thương lái) không hiện ở danh sách thương lái", (await vis(pf, "[data-testid=buyer-row]", { hasText: "Anh Tư" }).count()) === 0);
  // Thương lái chỉ mua loại khác thì không hiện
  sql(`update profiles set buy_crops='{xoai}' where id='${T}'`);
  await pf.goto(BASE + `/cho/${L}?xe=co`);
  await sec.waitFor();
  ok("Thương lái chỉ mua loại khác thì không hiện", (await vis(pf, "[data-testid=buyer-row]", { hasText: "Vựa Hai Tải" }).count()) === 0);
  sql(`update profiles set buy_crops='{}' where id='${T}'`);

  // 3. Chốt đơn với thương lái chưa có xe → nhắc tìm xe
  sql(`insert into produce_offers (listing_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, status)
       values ('${L}', '${N}', '${F}', '${N}', '${F}', 8000, 1000, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 2, 'accepted')`);
  await pf.goto(BASE + `/cho/${L}`);
  ok("Đơn chốt với thương lái chưa có xe thì nhắc tìm xe", await seen(vis(pf, "[data-testid=deal-need-truck]", { hasText: "Cô Năm Vựa" })));

  // 4. Đăng chuyến điền sẵn từ tin bán
  await vis(pf, "[data-testid=deal-need-truck]").click();
  await pf.waitForURL(/xe-cho\/dang\?tin=/);
  ok("Điền sẵn hàng", (await vis(pf, "input[name=goods]").inputValue()) === "Lúa");
  ok("Điền sẵn số lượng theo đơn đã chốt", (await vis(pf, "input[name=quantity]").inputValue()) === "1 tấn");
  ok("Điền sẵn chỗ giao = thương lái đã chốt", (await vis(pf, "input[name=to_place]").inputValue()).includes("Cô Năm Vựa"));
  ok("Chưa có chuyến xong thì không hiện giá tham khảo", (await vis(pf, "[data-testid=haul-hint]").count()) === 0);
  await vis(pf, "input[name=need_helper]").check();
  await vis(pf, "input[name=price]").fill("500");
  await vis(pf, "button", { hasText: "Xem lại rồi đăng" }).click();
  await vis(pf, "button", { hasText: "Đăng tìm xe" }).click();
  await pf.waitForURL(/xe-cho\/[0-9a-f-]{36}\?moi=1/);
  const TR = pf.url().split("/").pop().split("?")[0];
  ok("Lưu chuyến", sql(`select listing_id || '|' || price_offer || '|' || need_helper || '|' || quantity_kg || '|' || round(lat::numeric, 3) from haul_trips where id='${TR}'`) === `${L}|500000|true|1000.0|10.301`);
  ok("Người có xe gần được báo", sql(`select count(*) from notifications where user_id='${H}' and dedupe='ht:${TR}'`) === "1");
  ok("Người có xe ở xa không được báo", sql(`select count(*) from notifications where user_id='${H2}' and dedupe='ht:${TR}'`) === "0");
  ok("Người chưa bật nhận chở không được báo", sql(`select count(*) from notifications where user_id='${T}' and dedupe='ht:${TR}'`) === "0");
  ok("Chủ hàng thấy chưa có xe nhận", await seen(vis(pf, "[data-testid=trip-bids]", { hasText: "Chưa có xe nào gọi" })));

  // 5. Người có xe thấy chuyến quanh đây, bấm Gọi, gọi xong ghi giá
  await ph.goto(BASE + "/xe-cho");
  const near = vis(ph, "[data-testid=trips-near] [data-testid=trip-card]", { hasText: "lúa" });
  ok("Chuyến quanh đây", await seen(near));
  await near.locator("a[href^='tel:']").first().click();
  ok("Gọi xong hỏi nhận chở chưa", await seen(vis(ph, "[data-testid=ask-call]", { hasText: "Nhận chở chưa?" })));
  ok("Chủ hàng được báo có tên, số", (await wait(500), sql(`select body from notifications where user_id='${F}' and dedupe='hb:${TR}:${H}'`)).includes("0987654321"));
  await vis(ph, "[data-testid=ask-call]").getByRole("link", { name: /Nhận rồi, ghi giá/ }).click();
  await ph.waitForURL(/\/ghi/);
  await vis(ph, "input[name=price]").fill("550");
  await vis(ph, "button", { hasText: "Sáng" }).first().click();
  await vis(ph, "button", { hasText: "Ghi vào lịch chở" }).click();
  await ph.waitForURL(/lich-cho/);
  ok("Lưu giá đã chốt", sql(`select price || '|' || status || '|' || trip_time from haul_bids where trip_id='${TR}' and driver_id='${H}'`) === "550000|pending|Buổi sáng");
  ok("Chủ hàng được báo để xác nhận", sql(`select count(*) from notifications where user_id='${F}' and dedupe='hk:${TR}:${H}'`) === "1");
  ok("Người chưa bật nhận chở không gửi được", as(N, `select bid_haul_trip('${TR}', 400000, null);`) === "not_hauler");
  ok("Không tự nhận chuyến của mình", as(F, `update profiles set haul_on=true where id='${F}'; select bid_haul_trip('${TR}', 400000, null);`) === "own");
  sql(`update profiles set haul_on=false where id='${F}'`);
  ok("Người ở xa vẫn gửi được nếu thấy chuyến", as(H2, `select bid_haul_trip('${TR}', 450000, 'Xe tải lớn');`) === "ok");
  sql(`update profiles set is_admin=false where id='${N}'`); // quản trị thì xem được, bài này thử người thường
  ok("Thương lái khác không xem được lời nhận", as(N, `select count(*) from haul_bids where trip_id='${TR}';`) === "0");
  ok("Người nhận chỉ thấy lời của mình", as(H2, `select count(*) from haul_bids where trip_id='${TR}';`) === "1");

  // 6. Chủ hàng coi xe đã gọi (có phù hiệu hiện trước), bấm "Đúng rồi"
  await pf.goto(BASE + `/xe-cho/${TR}`);
  const cards = vis(pf, "[data-testid=trip-bids] [data-testid=hauler-card]");
  await cards.first().waitFor();
  ok("2 xe muốn chở", (await cards.count()) === 2);
  ok("Xe có phù hiệu hiện trước", (await cards.first().textContent()).includes("Anh Tư Ba Gác"));
  ok("Hỏi chủ hàng giá đã chốt", (await vis(pf, "[data-testid=confirm-trip]").textContent()).includes("550.000đ"));
  ok("Mỗi xe chỉ có nút Gọi và Zalo", (await cards.first().getByRole("link", { name: "Gọi", exact: true }).count()) === 1 && (await cards.first().getByRole("link", { name: "Zalo" }).count()) === 1 && (await cards.first().getByRole("button", { name: /Chọn xe/ }).count()) === 0);
  await vis(pf, "[data-testid=confirm-trip] button", { hasText: "Đúng rồi" }).first().click();
  await vis(pf, "[data-testid=trip-status]", { hasText: "Đã có xe" }).waitFor();
  ok("Chuyến đã có xe", sql(`select status || '|' || driver_id || '|' || agreed_price from haul_trips where id='${TR}'`) === `booked|${H}|550000`);
  ok("Xe khác bị từ chối", sql(`select status from haul_bids where trip_id='${TR}' and driver_id='${H2}'`) === "declined");
  ok("Xe được chọn được báo", sql(`select count(*) from notifications where user_id='${H}' and kind='haul_chosen'`) === "1");
  ok("Xe khác được báo đã có xe", sql(`select count(*) from notifications where user_id='${H2}' and dedupe='hx:${TR}'`) === "1");
  ok("Đã chọn thì không nhận thêm", as(H2, `select bid_haul_trip('${TR}', 400000, null);`) === "not_open");
  await ph.goto(BASE + `/xe-cho/${TR}`);
  ok("Tài xế thấy được chọn", await seen(vis(ph, "[data-testid=trip-driver]", { hasText: "hẹn xe bạn chở" })));

  // 7. Chở xong + chấm sao hai bên
  await pf.goto(BASE + `/xe-cho/${TR}`);
  await vis(pf, "button", { hasText: "Đã chở xong" }).click();
  await vis(pf, "[data-testid=trip-status]", { hasText: "Đã chở xong" }).waitFor();
  ok("Cộng số chuyến cho tài xế", sql(`select haul_trip_count from profiles where id='${H}'`) === "1");
  await vis(pf, "[data-testid=trip-rate] button[aria-label='5 sao']").click();
  await vis(pf, "[data-testid=trip-rate]", { hasText: "Bạn đã chấm" }).waitFor();
  ok("Chủ hàng chấm tài xế", sql(`select stars from ratings where trip_id='${TR}' and from_id='${F}' and to_id='${H}'`) === "5");
  ok("Sao trung bình tài xế", sql(`select rating_avg from profiles where id='${H}'`) === "5.0");
  await ph.goto(BASE + `/xe-cho/${TR}`);
  await vis(ph, "[data-testid=trip-rate] button[aria-label='4 sao']").click();
  await vis(ph, "[data-testid=trip-rate]", { hasText: "Bạn đã chấm" }).waitFor();
  ok("Tài xế chấm chủ hàng", sql(`select stars from ratings where trip_id='${TR}' and from_id='${H}' and to_id='${F}'`) === "4");
  ok("Người không chở không chấm được", as(H2, `insert into ratings (trip_id, from_id, to_id, stars) values ('${TR}', '${H2}', '${F}', 1) returning 1;`) !== "1");
  await ph.goto(BASE + "/xe-cho/xe-cua-toi");
  ok("Hồ sơ xe: số chuyến + tiền tháng", await seen(vis(ph, "[data-testid=hauler-stats]", { hasText: "550 ngàn" })));
  await ph.goto(BASE + "/lich-cho/thu-chi");
  ok("Chuyến tôi nhận chở vào sổ", await seen(vis(ph, "[data-testid=trip-line]", { hasText: "550.000đ" })));

  // 8. Giá tham khảo cho chuyến sau
  await pf.goto(BASE + "/xe-cho/dang");
  ok("Giá tham khảo từ chuyến đã xong", await seen(vis(pf, "[data-testid=haul-hint]", { hasText: "550 ngàn" })));
  ok("Không có tin bán thì chỗ lấy là nhà mình", (await vis(pf, "input[name=from_place]").inputValue()).includes("Phú Hòa"));

  // 9. Sắp thu hoạch quanh đây
  sql(`insert into plots (owner_id, name, crop, area, start_date, harvest_date, expected_kg, share_harvest, lat, lng)
       values ('${F}', 'e2e xe-cho', 'lua', 3, (now() at time zone 'Asia/Ho_Chi_Minh')::date - 90, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 5, 2400, true, 10.30, 105.30)`);
  await ph.goto(BASE + "/xe-cho");
  ok("Sắp thu hoạch 10 ngày tới", await seen(vis(ph, "[data-testid=harvest-soon]", { hasText: "Lúa" })));
  ok("Người không có xe, không phải thương lái không xem được", as(F, `select harvest_soon_near(10.3, 105.3, 20, 10);`) === "[]");

  // 10. Huỷ chuyến báo người đã nhận
  const T2 = JSON.parse(as(F, `select post_haul_trip(null, 'Bắp 40 bao', 800, 'Nhà tôi', 'Chợ xã', (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, null, false, false, null, null);`)).id;
  as(H, `select bid_haul_trip('${T2}', null, null);`);
  ok("Huỷ chuyến", as(F, `select cancel_haul_trip('${T2}');`) === "ok");
  ok("Người đã nhận được báo huỷ", sql(`select count(*) from notifications where user_id='${H}' and dedupe='hc:${T2}'`) === "1");
  ok("Ngày quá xa không đăng được", JSON.parse(as(F, `select post_haul_trip(null, 'Bắp', null, 'A nhà', 'B chợ', (now() at time zone 'Asia/Ho_Chi_Minh')::date + 90, null, false, false, null, null);`)).error === "bad_date");
  ok("Người khác không chọn xe giùm", as(N, `select choose_haul_bid((select id from haul_bids where trip_id='${T2}'));`) === "not_yours");
  ok("Không tự sửa chuyến trực tiếp", as(F, `update haul_trips set status='done' where id='${T2}' returning 1;`) !== "1");

  // Đã có xe ngoài app: đóng tin, báo xe đã nhận lời
  const T3 = JSON.parse(as(F, `select post_haul_trip(null, 'Bắp 20 bao', 400, 'Nhà tôi', 'Chợ xã', (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, null, false, false, null, null);`)).id;
  as(H, `select bid_haul_trip('${T3}', null, null);`);
  ok("Người khác không đóng chuyến giùm", as(N, `select close_haul_trip('${T3}');`) === "not_yours");
  await pf.goto(BASE + `/xe-cho/${T3}`);
  await vis(pf, "button", { hasText: "Tôi đã có xe" }).click();
  await pf.getByRole("dialog").getByRole("button", { name: /Xe khác/ }).click();
  await vis(pf, "[data-testid=trip-status]", { hasText: "Đã có xe" }).waitFor();
  ok("Có xe ngoài app thì đóng chuyến", sql(`select status || coalesce(driver_id::text, '-') from haul_trips where id='${T3}'`) === "done-");
  ok("Xe đã nhận lời được từ chối", sql(`select status from haul_bids where trip_id='${T3}' and driver_id='${H}'`) === "declined");

  // 11. Nút ＋ Đăng
  await pf.goto(BASE + "/dang");
  ok("Nút ＋ có Tìm xe chở hàng", await seen(vis(pf, "a[href='/xe-cho/dang']")));
  await ph.goto(BASE + "/dang");
  ok("Người làm thấy Chuyến hàng cần xe", await seen(vis(ph, "a[href='/xe-cho']")));
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Kịch bản chạy hết", false, e.message);
} finally {
  clean();
  sql(`delete from produce_offers where listing_id is null and farmer_id='${F}' and buyer_id='${N}';`);
  for (const p of JSON.parse(saved)) {
    const v = (x) => (x == null ? "null" : typeof x === "object" ? `'${JSON.stringify(x).replace("[", "{").replace("]", "}").replace(/"/g, "")}'` : `'${String(x).replace(/'/g, "''")}'`);
    sql(`update profiles set role=${v(p.role)}, full_name=${v(p.full_name)}, commune=${v(p.commune)}, district=${v(p.district)}, lat=${v(p.lat)}, lng=${v(p.lng)},
         vehicles=${v(p.vehicles)}, buy_crops=${v(p.buy_crops)}, haul_on=${v(p.haul_on)}, haul_vehicle=${v(p.haul_vehicle)}, haul_permit=${v(p.haul_permit)},
         haul_radius_km=${v(p.haul_radius_km)}, haul_trip_count=${v(p.haul_trip_count)} where id='${p.id}'`);
  }
  await b.close();
}
console.log(R.join("\n"));
const fails = R.filter((r) => r.startsWith("FAIL")).length;
console.log(`\n${R.length - fails}/${R.length} passed`);
process.exit(fails ? 1 : 0);
