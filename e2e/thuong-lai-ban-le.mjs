// Vai trò Chợ, bách hoá (chợ đầu mối, siêu thị, bách hoá, vựa lớn): ba vai trò lớn, nơi nhận hàng, cần mua mỗi ngày còn thiếu bao nhiêu,
// xếp người đi lấy hàng (người của mình, tự chở, thuê xe trên app), người chở bấm từng chỗ, chủ ruộng biết ai tới, giống và lịch sử trồng trên tin bán, quyền (RLS).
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
  await p.screenshot({ path: `${SHOT}ban-le-${n}.png`, fullPage: true });
};
const btn = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();

const pt = await session("0900000002");
const pf = await session("0900000001");
const pw = await session("0987654321");
const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const F = id("84900000001"), T = id("84900000002"), W = id("84987654321");
const ALL = `'${F}','${T}','${W}'`;
const cols = "role, full_name, commune, district, lat, lng, vehicles, buy_crops, buy_radius_km, buy_truck, buy_truck_kg, buy_kind, buy_market, receive_place, receive_hours, haul_on, haul_vehicle, haul_radius_km";
const saved = sql(`select json_agg(row_to_json(p)) from (select id, ${cols} from profiles where id in (${ALL})) p`);
const clean = () =>
  sql(`delete from produce_offers where buyer_id='${T}';
       delete from deliveries where buyer_id='${T}';
       delete from haul_trips where owner_id='${T}';
       delete from buy_requests where buyer_id='${T}';
       delete from produce_listings where owner_id='${F}' and note='test ban le';
       delete from plots where owner_id='${F}' and name='test-giong';
       delete from notifications where user_id in (${ALL}) and kind in ('giao','deal','haul_trip','haul_bid','haul_cancel');`);
clean();
sql(`update profiles set role='farmer', full_name='Chú Bảy Lợi', commune='Phú Hòa', district='Thoại Sơn', lat=10.30, lng=105.30, haul_on=false where id='${F}';
     update profiles set role='worker', full_name='Anh Nam', commune='Phú Hòa', district='Thoại Sơn', lat=10.31, lng=105.30, haul_on=true, haul_vehicle='xe_tai', haul_radius_km=50 where id='${W}';
     update profiles set role=null, full_name='Siêu thị An Phú', commune='Long Xuyên', district='An Giang', lat=10.38, lng=105.43, vehicles='{}', buy_crops='{khoai_lang}', buy_radius_km=120, buy_truck=null, buy_kind=null, receive_place=null, receive_hours=null, haul_on=false where id='${T}';`);
const plus = (n) => sql(`select (now() at time zone 'Asia/Ho_Chi_Minh')::date + ${n}`);
const [today, tomorrow] = [plus(0), plus(1)];
const deal = (kg, day, extra = {}) =>
  sql(`insert into produce_offers (listing_id, request_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, status, via, truck, crop, crop_label, off_name, off_phone)
       values (${extra.listing ? `'${extra.listing}'` : "null"}, null, '${T}', ${extra.off ? "null" : `'${F}'`}, '${T}', ${extra.off ? "null" : `'${F}'`}, 12000, ${kg}, '${day}', 'accepted', ${extra.off ? "'ngoai'" : "'goi'"}, '${extra.truck ?? "buyer"}', ${extra.off ? "'khoai_lang','Khoai lang','Cô Năm','0911222333'" : "null,null,null,null"}) returning id`).split("\n")[0];
const offer = (o, c) => sql(`select ${c} from produce_offers where id='${o}'`);
const notes = (u, like) => Number(sql(`select count(*) from notifications where user_id='${u}' and title like '%${like}%'`));

try {
  // 1. Chọn vai trò: ba vai trò lớn đứng trước, rồi ghi mua cho nơi nào
  await pt.goto(BASE + "/chon-vai-tro");
  const titles = await vis(pt, "button[name=role]").evaluateAll((l) => l.map((x) => x.value));
  ok("Ba vai trò lớn đứng trước", titles.slice(0, 3).join() === "worker,farmer,buyer" && titles.length === 6, titles.join());
  await shot(pt, "01-chon-vai-tro");
  await btn(pt, /^Chợ, bách hoá/).click();
  await pt.waitForURL(/ho-so|trang-chu/);
  await until(() => sql(`select role from profiles where id='${T}'`) === "buyer");
  await pt.goto(BASE + "/thu-mua");
  ok("Chưa ghi nơi mua thì hỏi", await seen(vis(pt, "[data-testid=ask-kind]")));
  await vis(pt, "[data-testid=ask-kind]").click();
  await pt.waitForURL(/noi-nhan/);
  await btn(pt, /Siêu thị/).click();
  await vis(pt, "input[name=receive_place]").fill("Kho rau An Phú, cổng số 2");
  await vis(pt, "input[name=receive_hours]").fill("2 giờ tới 5 giờ sáng");
  await shot(pt, "02-noi-nhan-hang");
  await btn(pt, "Lưu lại").click();
  await pt.waitForURL(/xe-thu-mua/);
  ok("Lưu siêu thị, chỗ nhận", sql(`select buy_kind||'|'||receive_place from profiles where id='${T}'`) === "sieu_thi|Kho rau An Phú, cổng số 2");
  sql(`update profiles set buy_truck=true, vehicles='{xe_tai}' where id='${T}'`);

  // 2. Đăng cần mua mỗi ngày
  await pt.goto(BASE + "/cho/can-mua/moi?loai=khoai_lang");
  ok("Siêu thị: chọn sẵn lấy mỗi ngày", await seen(pt.getByText("Cần bao nhiêu mỗi ngày?").filter({ visible: true })));
  await vis(pt, "input[name=quantity]").fill("300");
  await vis(pt, "input[name=price_min]").fill("12");
  await shot(pt, "03-can-mua-moi-ngay");
  await btn(pt, /Xem lại rồi đăng/).click();
  await shot(pt, "04-xem-lai-tin");
  await btn(pt, "Lên bảng giá").click();
  await pt.waitForURL(/can-mua\/[0-9a-f-]{36}/);
  ok("Tin lưu đúng", sql(`select frequency||'|'||quantity_kg::int||'|'||truck||'|'||receive_hours from buy_requests where buyer_id='${T}'`) === "hang_ngay|300|buyer|2 giờ tới 5 giờ sáng", sql(`select frequency, quantity_kg, truck, receive_hours from buy_requests where buyer_id='${T}'`));
  await pf.goto(pt.url().split("?")[0]);
  ok("Chủ ruộng thấy chỗ nhận, giờ nhận, siêu thị", (await seen(pf.getByText("Kho rau An Phú").filter({ visible: true }))) && (await seen(pf.getByText("Siêu thị (tự khai)").filter({ visible: true }))));
  await shot(pf, "05-chu-ruong-xem-tin");

  // 3. Hai đơn ngày mai: 200 ký của chủ ruộng trên app, 50 ký ghi ngoài app
  const L = sql(`insert into produce_listings (owner_id, crop, crop_label, variety, quantity_kg, price_per_kg, ready_from, commune, district, lat, lng, note)
                 values ('${F}', 'khoai_lang', 'Khoai lang', 'Tím Nhật', 900, 12000, '${today}', 'Phú Hòa', 'Thoại Sơn', 10.301, 105.301, 'test ban le') returning id`).split("\n")[0];
  const A = deal(200, tomorrow, { listing: L }), B = deal(50, tomorrow, { off: true });
  await pt.goto(BASE + "/thu-mua");
  ok("Quầy: ngày mai còn thiếu 50 ký", await seen(vis(pt, "[data-testid=my-need]", { hasText: "Ngày mai còn thiếu 50 ký" })), await vis(pt, "[data-testid=my-item]").innerText().catch(() => "không thấy"));
  ok("Báo 2 đơn chưa có người đi lấy", await seen(vis(pt, "a[href='/giao-hang']", { hasText: "2 chưa ai lấy" })));
  await shot(pt, "06-quay-thu-mua");

  // 4. Xếp một người đi lấy cả hai chỗ
  await vis(pt, "a[href='/giao-hang']", { hasText: "Hàng về" }).click();
  await pt.waitForURL(/giao-hang$/);
  await vis(pt, "[data-testid=need-driver]").waitFor();
  ok("Hai đơn cùng ngày được đánh dấu sẵn", (await vis(pt, "input[name=don]:checked").count()) === 2);
  await shot(pt, "07-hang-ve");
  await btn(pt, "Xếp người đi lấy").click();
  await pt.waitForURL(/xep\?/);
  ok("Gộp hai chỗ lấy", await seen(vis(pt, "[data-testid=plan-goods]", { hasText: "tổng 250 ký" })));
  await btn(pt, /Người của mình/).click();
  await vis(pt, "input[name=driver_name]").fill("Anh Nam");
  await vis(pt, "input[name=driver_phone]").fill("0987 654 321");
  await shot(pt, "08-ai-di-lay");
  await btn(pt, /Xong, báo chủ ruộng/).click();
  await pt.waitForURL(/giao-hang\/[0-9a-f-]{36}/);
  const D = offer(A, "delivery_id");
  ok("Hai đơn chung một chuyến", !!D && offer(B, "delivery_id") === D);
  ok("Người chở và chủ ruộng được báo", notes(W, "nhờ bạn đi lấy hàng") === 1 && notes(F, "cho người tới lấy hàng") === 1);
  await vis(pt, "[data-testid=stop]").first().waitFor();
  await shot(pt, "09-chuyen-di-lay");
  await pf.goto(`${BASE}/cho/don/${A}`);
  ok("Chủ ruộng thấy ai tới lấy", await seen(vis(pf, "[data-testid=deal-delivery]", { hasText: "Anh Nam tới lấy hàng" })));
  await shot(pf, "10-chu-ruong-biet-ai-toi");

  // 5. Quyền
  ok("Người chở thấy chỗ lấy, không thấy giá", as(W, `select delivery_stops('${D}')::text`).includes("Chú Bảy Lợi") && !/12000|price/.test(as(W, `select delivery_stops('${D}')::text`)) && as(W, `select count(*) from produce_offers where id='${A}'`) === "0");
  ok("Chủ ruộng không đọc được chỗ lấy khác", as(F, `select delivery_stops('${D}')::text`) === "[]" && as(F, `select count(*) from deliveries where id='${D}'`) === "1");
  ok("Không ai sửa thẳng bảng", /permission denied/.test(as(W, `update deliveries set state='toi' where id='${D}'`)) && /permission denied/.test(as(T, `insert into deliveries (buyer_id, kind, ship_date) values ('${T}','nha','${today}')`)));
  ok("Không tự gán đơn vào chuyến", as(T, `update produce_offers set delivery_id=null where id='${A}'`) === "" && offer(A, "delivery_id") === D);
  ok("Chủ ruộng không bấm thay được", as(F, `select delivery_step('${D}','lay','${A}')`) === "not_yours" && as(F, `select cancel_delivery('${D}')`) === "not_yours");
  ok("Người khác không lấy đơn của siêu thị", as(F, `select plan_delivery(array['${B}']::uuid[],'Ai Đó',null,'${tomorrow}',null,null)::text`).includes("moved"));

  // 6. Nhắc buổi chiều, rồi người chở đi lấy
  const cron = await (await fetch(BASE + "/api/cron/chieu", { headers: { authorization: `Bearer ${CRON}` } })).json();
  ok("6 giờ chiều nhắc người chở", cron.pickups >= 1 && notes(W, "Mai bạn đi lấy hàng") === 1, JSON.stringify(cron));
  await pw.goto(BASE + "/trang-chu");
  ok("Người chở thấy ngay ở Tin xóm", await seen(vis(pw, "[data-testid=my-hauls]", { hasText: "2 chỗ lấy, 250 ký" })));
  await vis(pw, "[data-testid=my-hauls] a").first().click();
  await pw.waitForURL(/giao-hang\/[0-9a-f-]{36}/);
  await vis(pw, "[data-testid=stop]").first().waitFor();
  await shot(pw, "11-nguoi-cho-xem");
  const stopA = vis(pw, "[data-testid=stop]", { hasText: "Chú Bảy Lợi" });
  await stopA.getByRole("button", { name: /Lấy hàng rồi/ }).click();
  ok("Lấy một chỗ: đang chở về", await until(() => sql(`select state from deliveries where id='${D}'`) === "dang"));
  await btn(pw, /Hàng tới nơi rồi/).click();
  ok("Tới nơi", await until(() => sql(`select state from deliveries where id='${D}'`) === "toi"));
  ok("Chỗ chưa lấy về lại danh sách", offer(B, "coalesce(delivery_id::text,'-')") === "-" && offer(A, "delivery_id") === D);
  await pt.goto(BASE + "/giao-hang");
  ok("Siêu thị thấy hàng tới, chờ cân", (await seen(vis(pt, "[data-testid=arrived]", { hasText: "Khoai lang" }))) && (await seen(vis(pt, "[data-testid=need-driver]", { hasText: "Cô Năm" }))));
  await shot(pt, "12-hang-toi-cho-can");
  sql(`update deliveries set arrived_at=now()-interval '8 days' where id='${D}'`);
  ok("Quá 7 ngày người chở thôi thấy số chủ ruộng", as(W, `select delivery_stops('${D}')::text`) === "[]");

  sql(`update deliveries set state='dang', arrived_at=null where id='${D}'; update produce_offers set status='done', done_at=now() where id='${A}'`);
  await pt.goto(BASE + "/giao-hang");
  ok("Cân tại ruộng xong, hàng đang về vẫn hiện", await seen(vis(pt, "[data-testid=delivery-card]", { hasText: "200 ký" })));

  // 7. Thuê xe trên app: tin công khai không lộ tên chủ ruộng
  const C = deal(100, tomorrow, { listing: L });
  await pt.goto(`${BASE}/giao-hang/xep?don=${C}`);
  await btn(pt, /Thuê xe trên app/).click();
  await shot(pt, "13-thue-xe");
  await vis(pt, "a", { hasText: "Đăng tìm xe" }).click();
  await pt.waitForURL(/xe-cho\/dang/);
  const from = await vis(pt, "input[name=from_place]").inputValue();
  ok("Điền sẵn, chỉ ghi xã", from === "Ruộng ở Phú Hòa" && (await vis(pt, "input[name=to_place]").inputValue()).startsWith("Kho rau"), from);
  await btn(pt, /Xem lại rồi đăng/).click();
  await btn(pt, "Đăng tìm xe").click();
  await pt.waitForURL(/xe-cho\/[0-9a-f-]{36}/);
  const D2 = offer(C, "delivery_id"), trip = sql(`select trip_id from deliveries where id='${D2}'`);
  ok("Chuyến nối vào đơn, đặt ở ruộng", !!trip && sql(`select lat from haul_trips where id='${trip}'`) === "10.301");
  ok("Chưa hẹn thì xe chưa thấy chủ ruộng", as(W, `select delivery_stops('${D2}')::text`) === "[]");
  as(W, `select call_trip('${trip}','call')`);
  ok("Xe ghi giá", as(W, `select claim_trip('${trip}', 300000, '${tomorrow}', 'Sáng sớm', false)`) === "ok");
  await pt.reload();
  await vis(pt, "[data-testid=confirm-trip]").getByRole("button", { name: /Đúng rồi/ }).click();
  ok("Hẹn xe", await until(() => sql(`select status from haul_trips where id='${trip}'`) === "booked"));
  ok("Báo chủ ruộng xe nào tới", notes(F, "cho xe tới lấy hàng") === 1);
  await pw.goto(`${BASE}/xe-cho/${trip}`);
  await vis(pw, "[data-testid=trip-stops]").click();
  ok("Xe đã hẹn thấy chỗ lấy", await seen(vis(pw, "[data-testid=stop]", { hasText: "Chú Bảy Lợi" })));
  await pt.goto(`${BASE}/giao-hang/${D2}`);
  ok("Tính tiền xe một ký", await seen(vis(pt, "[data-testid=freight]", { hasText: "3.000đ" })));
  await shot(pt, "14-thue-xe-da-hen");
  await pt.goto(`${BASE}/xe-cho/${trip}`);
  await btn(pt, /Đã chở xong/).click();
  ok("Xe chở xong thì hàng tới", await until(() => sql(`select state from deliveries where id='${D2}'`) === "toi"));

  // 8. Người chở từ chối; đổi qua chủ ruộng chở thì chuyến tự bỏ
  as(T, `select plan_delivery(array['${B}']::uuid[],'Anh Nam','0987654321','${tomorrow}','Sáng sớm','Kho')`);
  await pw.goto(BASE + "/giao-hang");
  await vis(pw, `[data-testid=my-hauls] a[href='/giao-hang/${offer(B, "delivery_id")}']`).click();
  await btn(pw, /không chở được/).click();
  ok("Người chở từ chối, đơn chờ xếp lại", (await until(() => offer(B, "coalesce(delivery_id::text,'-')") === "-")) && notes(T, "không chở được") === 1);
  as(T, `select plan_delivery(array['${B}']::uuid[],'Anh Nam','0987654321','${tomorrow}',null,null)`);
  const D3 = offer(B, "delivery_id");
  await pt.goto(`${BASE}/giao-hang/xep?thay=${D3}`);
  await btn(pt, /Tôi tự chở/).click();
  await btn(pt, /Xong, báo chủ ruộng/).click();
  await pt.waitForURL(/giao-hang\/[0-9a-f-]{36}/);
  ok("Đổi qua tự chở, báo người cũ", (await seen(vis(pt, "[data-testid=driver]", { hasText: "Bạn tự chở" }))) && sql(`select state from deliveries where id='${D3}'`) === "huy" && notes(W, "giao chuyến hàng cho người khác") === 1);
  const D4 = offer(B, "delivery_id");
  sql(`update produce_offers set truck='farmer' where id='${B}'`);
  ok("Chủ ruộng chở thì chuyến tự bỏ", sql(`select state from deliveries where id='${D4}'`) === "huy" && offer(B, "coalesce(delivery_id::text,'-')") === "-");
  await pt.goto(BASE + "/giao-hang");
  ok("Đơn nằm ở Chủ ruộng chở tới", await seen(vis(pt, "[data-testid=by-farmer]", { hasText: "Cô Năm" })));

  // 9. Giống và lịch sử trồng: chủ ruộng ghi, người mua coi
  const P = sql(`insert into plots (owner_id, name, crop, start_date, harvest_date, lat, lng) values ('${F}', 'test-giong', 'khoai_lang', '${plus(-60)}', '${plus(5)}', 10.301, 105.301) returning id`).split("\n")[0];
  sql(`update produce_listings set plot_id='${P}' where id='${L}';
       insert into plot_inputs (plot_id, owner_id, kind, item, item_label, qty, unit, phi_days, used_on) values ('${P}','${F}','phan','npk','Phân NPK 16-16-8',50,'kg',0,'${plus(-40)}'), ('${P}','${F}','thuoc','abc','Thuốc trừ sâu A',2,'chai',7,'${plus(-20)}')`);
  await pt.goto(`${BASE}/cho/${L}`);
  ok("Chưa ghi giống thì nói rõ để hỏi", await seen(vis(pt, "[data-testid=seed-part]", { hasText: "Lấy ở đâu" })) && (await vis(pt, "[data-testid=seed-part]").innerText()).includes("Chưa ghi"));
  const pic = `${SHOT}ban-le-02-noi-nhan-hang.png`;
  await pf.goto(`${BASE}/cho/${L}`);
  await vis(pf, "[data-testid=edit-seed] summary").click();
  await vis(pf, "input[name=seed_from]").fill("Trại giống huyện Bình Tân");
  await vis(pf, "label", { hasText: "Giống mới lấy về" }).click();
  await vis(pf, "input[name=seed_kg]").fill("300");
  await pf.locator("[data-testid=seed-form] input[type=file]").setInputFiles(pic);
  await vis(pf, "[data-testid=seed-form] img").first().waitFor();
  await btn(pf, "Lưu phần giống").click();
  ok("Lưu giống vào tin và thửa", await until(() => sql(`select l.seed_from||'|'||l.seed_times||'|'||l.seed_kg||'|'||cardinality(l.seed_photos)||'|'||(p.seed_from=l.seed_from) from produce_listings l join plots p on p.id=l.plot_id where l.id='${L}'`) === "Trại giống huyện Bình Tân|1|300.0|1|true"));
  await pf.goto(`${BASE}/ruong-cua-toi/${P}?mo=hinh`);
  await vis(pf, "[data-testid=growth-photos] form").waitFor();
  await pf.waitForLoadState("networkidle");
  await vis(pf, "input[name=note]").fill("lá xanh, gốc to");
  await pf.locator("[data-testid=growth-photos]:visible input[type=file]").first().setInputFiles(pic);
  await vis(pf, "[data-testid=growth-photos] form img").first().waitFor();
  await shot(pf, "15-hinh-ruong");
  await btn(pf, "Lưu hình").click();
  ok("Lưu hình ruộng", await until(() => sql(`select count(*) from plot_photos where plot_id='${P}' and public`) === "1"));
  await pt.goto(`${BASE}/cho/${L}`);
  ok("Người mua thấy giống", await seen(vis(pt, "[data-testid=seed-part]", { hasText: "Giống mới, vụ đầu" })));
  ok("Người mua thấy bón, phun, hình ruộng", (await seen(vis(pt, "[data-testid=diary-photo]", { hasText: "60 ngày tuổi, lá xanh, gốc to" }))) && (await vis(pt, "[data-testid=diary-count]").innerText()).replace(/\s+/g, " ").includes("1 lần bón phân"));
  await shot(pt, "16-giong-lich-su-trong");
  ok("Người khác không đọc, không sửa thẳng hình ruộng", as(T, `select count(*) from plot_photos`) === "0" && /row-level security/.test(as(T, `insert into plot_photos (plot_id, owner_id, path, taken_on) values ('${P}','${T}','${T}/a.jpg','${today}')`)));
  sql(`update plot_photos set public=false where plot_id='${P}'`);
  ok("Hình đang ẩn thì người mua không thấy", as(T, `select jsonb_array_length(listing_inputs('${L}')->'photos')`) === "0");

  // 10. Thương lái lớn: phải ghi bán cho chợ đầu mối nào; chủ ruộng thấy
  await pt.goto(BASE + "/ho-so/noi-nhan");
  await btn(pt, /Vựa lớn/).click();
  await btn(pt, "Lưu lại").click();
  ok("Chưa ghi chợ thì chưa lưu", sql(`select buy_kind from profiles where id='${T}'`) === "sieu_thi");
  await vis(pt, "input[name=buy_market]").fill("Chợ đầu mối Bình Minh");
  await shot(pt, "17-vua-lon");
  await btn(pt, "Lưu lại").click();
  ok("Lưu vựa lớn", await until(() => sql(`select buy_kind||'|'||buy_market from profiles where id='${T}'`) === "thuong_lai|Chợ đầu mối Bình Minh"));
  await pf.goto(`${BASE}/cho/${L}`);
  ok("Chủ ruộng thấy bán cho chợ nào", await seen(vis(pf, "[data-testid=buyer-row]", { hasText: "Bán cho Chợ đầu mối Bình Minh" })));
  await shot(pf, "18-ai-mua");
} catch (e) {
  R.push("ERROR " + e.message.slice(0, 400));
  for (const [n, p] of [["t", pt], ["f", pf], ["w", pw]]) await p.screenshot({ path: `${SHOT}ban-le-loi-${n}.png` }).catch(() => {});
} finally {
  clean();
  sql(`update profiles p set (${cols}) = (select ${cols.split(", ").map((c) => "r." + c).join(", ")} from json_populate_recordset(null::profiles, $j$${saved}$j$) r where r.id = p.id) where p.id in (${ALL})`);
  await b.close();
}
ok("Không lỗi trên trang", errs.length === 0, errs.join(" | ").slice(0, 300));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
