// Đơn mua bán từ cuộc gọi tới lúc trả đủ tiền: thương lái khai có xe, Tin xóm có giá mua trước, bấm Gọi thì app hỏi
// "Chốt giá được chưa?" (tải lại vẫn hỏi), ghi giá, chủ ruộng bấm "Đúng rồi", cân từng bao có số lẻ, bao lạ thì hỏi lại,
// mất sóng vẫn cân, sửa / thêm bao có ghi lịch sử, hai bên xác nhận số ký, trả tiền từng lần có ảnh, đơn chưa đủ / đã đủ,
// lịch sử cuộc gọi, lô mua ngoài app, ai lo xe, việc 6 giờ chiều, quyền (RLS).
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
  await p.screenshot({ path: `${SHOT}don-${n}.png`, fullPage: true });
};
const btn = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();

const pf = await session("0900000001");
const pt = await session("0900000002");
const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const F = id("84900000001"), T = id("84900000002"), X = id("84987654321");
const ALL = `'${F}','${T}'`;
const cols = "role, full_name, commune, district, lat, lng, vehicles, buy_crops, buy_radius_km, buy_truck, buy_truck_kg, buy_kind, haul_on";
const saved = sql(`select json_agg(row_to_json(p)) from (select id, ${cols} from profiles where id in (${ALL})) p`);
const clean = () =>
  sql(`delete from produce_offers where buyer_id='${T}' and (farmer_id='${F}' or farmer_id is null);
       delete from produce_listings where owner_id='${F}' and note='Lúa khô, xe vô tới ruộng';
       delete from contacts where from_id in (${ALL}) and to_id in (${ALL});
       delete from money_entries where owner_id in (${ALL});
       delete from notifications where user_id in (${ALL}) and kind in ('call','deal','ask_call','offer_new','offer_accepted','offer_done');`);
clean();
sql(`update profiles set role='farmer', full_name='Chú Bảy Lợi', commune='Phú Hòa', district='Thoại Sơn', lat=10.30, lng=105.30, haul_on=false where id='${F}';
     update profiles set role='buyer', full_name='Vựa Ba Tâm', commune='Phú Hòa', district='Thoại Sơn', lat=10.32, lng=105.31, vehicles='{}', buy_crops='{lua}', buy_radius_km=30, buy_truck=null, buy_truck_kg=null, buy_kind='thuong_lai', haul_on=false where id='${T}';`);
const L = sql(`insert into produce_listings (owner_id, crop, crop_label, variety, quantity_kg, price_per_kg, ready_from, commune, district, lat, lng, note)
               values ('${F}', 'lua', 'Lúa', 'OM18', 2000, 8600, (now() at time zone 'Asia/Ho_Chi_Minh')::date, 'Phú Hòa', 'Thoại Sơn', 10.301, 105.301, 'Lúa khô, xe vô tới ruộng') returning id`);
const offer = (c, w = `listing_id='${L}'`) => sql(`select ${c} from produce_offers where ${w}`);

try {
  // 1. Thương lái khai có xe
  await pt.goto(BASE + "/trang-chu");
  ok("Chưa khai xe thì hỏi", await seen(vis(pt, "[data-testid=ask-truck]")));
  ok("Tin xóm: giá mua đứng trước hàng đang bán", await pt.evaluate(() => { const a = document.querySelector("[data-testid=buyer-prices]"), c = document.querySelector("[data-testid=buyer-goods]"); return !!a && !!c && !!(a.compareDocumentPosition(c) & 4); }));
  await shot(pt, "01-tin-xom-thuong-lai");
  await vis(pt, "[data-testid=ask-truck]").click();
  await pt.waitForURL(/xe-thu-mua/);
  await btn(pt, /Có xe/).click();
  await vis(pt, "label", { hasText: "Xe tải" }).first().click();
  await vis(pt, "input[name=tons]").fill("2,5");
  await shot(pt, "02-khai-xe");
  await btn(pt, "Lưu lại").click();
  ok("Lưu có xe", await until(() => sql(`select buy_truck||'|'||buy_truck_kg||'|'||vehicles[1] from profiles where id='${T}'`).startsWith("true|2500")), sql(`select buy_truck||'|'||buy_truck_kg from profiles where id='${T}'`));
  await pf.goto(BASE + `/cho/${L}`);
  ok("Chủ ruộng thấy thương lái có xe", await seen(vis(pf, "[data-testid=buyer-row]", { hasText: "Vựa Ba Tâm" })));
  await shot(pf, "03-thuong-lai-quanh-day");

  // 2. Bấm Gọi: hỏi chốt chưa, tải lại vẫn hỏi
  await pt.goto(BASE + `/cho/${L}`);
  await vis(pt, "[data-testid=market-contact] a[href^='tel:']").first().click();
  ok("Gọi xong hỏi chốt giá chưa", await seen(vis(pt, "[data-testid=ask-call]", { hasText: "Chốt giá được chưa?" })));
  ok("Chủ ruộng được báo ai gọi", await until(() => Number(sql(`select count(*) from notifications where user_id='${F}' and kind='call'`)) > 0));
  await pt.goto(BASE + "/trang-chu");
  ok("Chưa trả lời thì Tin xóm còn hỏi", await seen(vis(pt, "[data-testid=pending-calls]", { hasText: "Chú Bảy Lợi" })));
  await shot(pt, "04-hoi-chot-gia");
  await vis(pt, "[data-testid=pending-calls]").getByRole("link", { name: /Chốt rồi/ }).click();
  await pt.waitForURL(/cho\/chot/);

  // 3. Ghi giá
  ok("Điền sẵn giá, số lượng", (await vis(pt, "input[name=price]").inputValue()) === "8,6" && (await vis(pt, "input[name=quantity]").inputValue()) === "2");
  await vis(pt, "input[name=price]").fill("8,5");
  await btn(pt, /Tôi lo xe/).click();
  await btn(pt, "Có cọc").click();
  await vis(pt, "input[name=deposit]").fill("2");
  ok("Tính sẵn tiền", (await vis(pt, "[data-testid=deal-sum]").innerText()).includes("17 triệu"));
  await shot(pt, "05-ghi-gia");
  await btn(pt, /Ghi lại, báo/).click();
  await pt.waitForURL(/cho\/don\/[0-9a-f-]{36}/);
  const D = offer("id");
  const url = `${BASE}/cho/don/${D}`;
  ok("Đơn lưu đúng", offer("price_per_kg||'|'||quantity_kg||'|'||truck||'|'||status") === "8500|2000.0|buyer|accepted", offer("price_per_kg||'|'||quantity_kg||'|'||truck||'|'||status"));
  ok("Chờ chủ ruộng xác nhận", offer("confirm_by") === F);
  await pt.goto(BASE + "/trang-chu");
  await vis(pt, "[data-testid=buyer-goods]").waitFor();
  ok("Ghi rồi thì thôi hỏi", (await vis(pt, "[data-testid=pending-calls]").count()) === 0);
  await pf.goto(BASE + "/trang-chu");
  ok("Tin xóm chủ ruộng nhắc đơn chờ", await seen(vis(pf, "[data-testid=deal-todo]", { hasText: "đang chờ bạn xác nhận" })));
  await pf.goto(url);
  ok("Hỏi đúng như đã nói không", await seen(vis(pf, "[data-testid=confirm-deal]", { hasText: "8.500đ" })));
  await shot(pf, "06-xac-nhan-gia");
  await btn(pf, "Đúng rồi").click();
  ok("Hai bên xác nhận giá", await until(() => offer("coalesce(confirm_by::text, '-')") === "-"));
  ok("Cọc cũng xác nhận luôn", sql(`select amount||'|'||(confirmed_at is not null) from deal_payments where offer_id='${D}'`) === "2000000|true", sql(`select amount, confirmed_at from deal_payments where offer_id='${D}'`));
  ok("Thương lái có xe: khỏi tìm xe", await seen(vis(pf, "[data-testid=no-truck-needed]")));

  // 4. Cân từng bao
  await pt.goto(url);
  await vis(pt, "[data-testid=start-weigh]").click();
  await pt.waitForURL(/\/can$/);
  await btn(pt, /Từng bao/).waitFor();
  await shot(pt, "07-can-kieu-nao");
  await btn(pt, /Từng bao/).click();
  const type = async (s) => { for (const k of s) await btn(pt, k).click(); };
  const total = async (t) => seen(vis(pt, "[data-testid=weigh-total]", { hasText: t }));
  await type("432");
  await type("521");
  ok("Gõ 3 số là qua bao kế, có số lẻ", await total("95,3"));
  await type("45");
  await btn(pt, "Chẵn ký").click();
  await type("480");
  ok("Chẵn ký", await total("188,3"));
  await type("950");
  ok("Bao lạ thì hỏi lại", await seen(vis(pt, "[data-testid=odd-bag]", { hasText: "95" })));
  await shot(pt, "08-bao-la");
  await btn(pt, "Gõ lại").click();
  await type("495");
  ok("Cộng đúng 5 bao", await total("237,8"));
  ok("Đã lên máy chủ", await until(() => sql(`select count(*)||'|'||sum(kg) from deal_weighs where offer_id='${D}' and not removed`) === "5|237.8"), sql(`select count(*)||'|'||sum(kg) from deal_weighs where offer_id='${D}'`));
  // Sửa bao 2: 52,1 thành 51,2; thêm bao sót sau bao 3
  await btn(pt, /^Bao 2,/).click();
  await vis(pt, "[data-testid=edit-bag] input").fill("51,2");
  await shot(pt, "09-sua-bao");
  await btn(pt, "Lưu số mới").click();
  ok("Sửa bao cân sai", await total("236,9"));
  await btn(pt, /^Bao 3,/).click();
  await btn(pt, "Thêm bao sót").click();
  await vis(pt, "[data-testid=edit-bag] input").fill("44,4");
  await btn(pt, "Thêm bao này").click();
  ok("Thêm bao sót", await total("281,3"));
  // Mất sóng vẫn cân
  await pt.context().setOffline(true);
  await type("500");
  ok("Mất sóng vẫn cân", (await total("331,3")) && (await seen(vis(pt, "[data-testid=weigh-status]", { hasText: "mất sóng" }))));
  await shot(pt, "10-mat-song");
  await pt.context().setOffline(false);
  ok("Có sóng tự gửi", await until(() => sql(`select count(*)||'|'||sum(kg) from deal_weighs where offer_id='${D}' and not removed`) === "7|331.3", 15000), sql(`select count(*)||'|'||sum(kg) from deal_weighs where offer_id='${D}' and not removed`));
  await pt.reload();
  ok("Mở lại cân tiếp", await total("331,3"));
  await shot(pt, "11-dang-can");
  await btn(pt, "Cân xong").click();
  await btn(pt, "Đổi").click();
  await btn(pt, "5 bao trừ 1 ký").click();
  await vis(pt, "[data-testid=weigh-group] summary").first().click();
  ok("Trừ bao, tính tiền", (await vis(pt, "[data-testid=weigh-sum]").innerText()).includes("2.804.150"), await vis(pt, "[data-testid=weigh-sum]").innerText());
  await shot(pt, "12-bang-can");
  await btn(pt, /Gửi Chú Bảy Lợi xác nhận/).click();
  await pt.waitForURL(/cho\/don\/[0-9a-f-]{36}$/);

  // 5. Chủ ruộng coi bảng cân, báo sai, rồi xác nhận
  await pf.goto(url + "/bang-can");
  ok("Bảng cân có lịch sử sửa", (await seen(vis(pf, "[data-testid=weigh-log]", { hasText: "Đã sửa 2 lần" }))) && (await vis(pf, "[data-testid=weigh-log]").innerText()).includes("Từ 52,1 ký thành 51,2 ký"), await vis(pf, "[data-testid=weigh-log]").innerText());
  await shot(pf, "13-lich-su-sua");
  await pf.goto(url);
  ok("Hỏi số ký đúng không", await seen(vis(pf, "[data-testid=confirm-weigh]", { hasText: "329,9 ký, đúng không?" })));
  await shot(pf, "14-xac-nhan-so-ky");
  await btn(pf, "Có bao chưa đúng").click();
  await vis(pf, "[data-testid=confirm-weigh] input:not([type=hidden])").fill("4");
  await btn(pf, "Báo để coi lại").click();
  ok("Báo sai thì mở lại bảng cân", await until(() => offer("weigh_state") === "dang"));
  await pt.goto(url);
  ok("Thương lái thấy bao nào sai", await seen(pt.getByText("Bao 4 chưa đúng, coi lại giúp.").filter({ visible: true })));
  await vis(pt, "[data-testid=start-weigh]").click();
  await btn(pt, "Xem bảng").click();
  await btn(pt, /Gửi Chú Bảy Lợi xác nhận/).click();
  await pt.waitForURL(/cho\/don\/[0-9a-f-]{36}$/);
  await pf.goto(url);
  await vis(pf, "[data-testid=confirm-weigh]").waitFor();
  await btn(pf, "Đúng rồi").click();
  ok("Xác nhận số ký", await until(() => offer("status||'|'||weigh_state||'|'||final_amount") === "done|xong|2804150"), offer("status||'|'||weigh_state||'|'||final_amount"));
  ok("Cân xong thì không ghi thêm được", as(T, `select weigh_ops('${D}', 'bao', '[]'::jsonb)`) === "locked", as(T, `select weigh_ops('${D}', 'bao', '[]'::jsonb)`));

  // 6. Trả tiền từng lần, có ảnh
  await pt.goto(url + "/tra");
  await vis(pt, "input[name=amount]").fill("0,5");
  await btn(pt, "Chuyển khoản").click();
  await pt.locator("input[type=file]").first().setInputFiles(process.env.RECEIPT ?? "public/icon-512.png");
  await vis(pt, "img[alt^='Ảnh']").first().waitFor();
  await shot(pt, "15-ghi-tra-tien");
  await btn(pt, /Báo Chú Bảy Lợi/).click();
  await pt.waitForURL(/cho\/don\/[0-9a-f-]{36}$/);
  await pf.goto(url);
  ok("Người bán coi ảnh rồi mới bấm", (await seen(vis(pf, "[data-testid=confirm-pay]", { hasText: "500.000đ" }))) && (await seen(vis(pf, "[data-testid=confirm-pay] img"))) && (await vis(pf, "[data-testid=confirm-pay] img").first().evaluate((i) => i.decode().then(() => i.naturalWidth > 0))));
  await shot(pf, "16-nhan-tien-chua");
  ok("Người ngoài không xem được ảnh", as(X, `select count(*) from storage.objects where bucket_id='receipts'`) === "0");
  ok("Người ngoài không xem được đơn", as(X, `select (select count(*) from produce_offers where id='${D}') + (select count(*) from deal_weighs where offer_id='${D}') + (select count(*) from deal_payments where offer_id='${D}')`) === "0");
  ok("Người mua không tự xác nhận tiền", as(T, `select confirm_payment((select id from deal_payments where offer_id='${D}' and not deposit), true)`) !== "ok");
  await btn(pf, "Nhận đủ rồi").click();
  ok("Còn thiếu đúng", await seen(vis(pf, "[data-testid=deal-money]", { hasText: "304.150đ" })), await vis(pf, "[data-testid=deal-money]").innerText());
  await btn(pf, "Hẹn ngày trả đủ").click();
  await btn(pf, /^Ngày mốt/).click();
  await btn(pf, "Lưu ngày hẹn").click();
  ok("Hẹn ngày trả đủ", await until(() => offer("coalesce(pay_due::text,'')") !== ""));
  await pf.goto(BASE + "/cho/cua-toi");
  ok("Đơn chưa đủ mở sẵn, ghi còn thiếu", await seen(vis(pf, "[data-testid=owed-to-me]", { hasText: "304.150đ" })));
  await shot(pf, "17-don-chua-du");
  await pt.goto(url);
  await shot(pt, "18-don-mua-chua-du");
  // Chi phí riêng của thương lái
  await vis(pt, "input[name=xe_cho]").fill("100");
  await vis(pt, "[data-testid=cost-form] button").click();
  ok("Ghi tiền xe vào sổ", await until(() => sql(`select amount from money_entries where owner_id='${T}' and ref='${D}' and kind='xe_cho'`) === "100000"));
  await pt.goto(url + "/tra");
  await btn(pt, /^Hết/).click();
  await btn(pt, "Tiền mặt").click();
  await btn(pt, /Báo Chú Bảy Lợi/).click();
  await pt.waitForURL(/cho\/don\/[0-9a-f-]{36}$/);
  await pf.goto(url);
  await vis(pf, "[data-testid=confirm-pay]").waitFor();
  await btn(pf, "Số tiền khác").click();
  await vis(pf, "#other-amount").fill("0,3");
  await btn(pf, "Ghi số này").click();
  ok("Nhận khác số ghi: lấy số người nhận", await until(() => sql(`select count(*) from deal_payments where offer_id='${D}' and amount=300000 and claimed_amount=304150`) === "1"));
  await pf.goto(url + "/tra");
  await btn(pf, /^Hết 4\.150đ/).click();
  await btn(pf, "Tiền mặt").click();
  await btn(pf, /Báo Vựa Ba Tâm/).click();
  await pf.waitForURL(/cho\/don\/[0-9a-f-]{36}$/);
  ok("Đủ tiền", await seen(vis(pf, "[data-testid=deal-money]", { hasText: "Đủ rồi" })));
  await shot(pf, "19-don-da-du");
  await pf.goto(BASE + "/cho/cua-toi?tab=du");
  ok("Đơn đã đủ mở lại được", await seen(vis(pf, "[data-testid=deal-list] [data-testid=deal-card]", { hasText: "Đã trả đủ" })));

  // 7. Lịch sử cuộc gọi
  await pt.goto(BASE + "/cuoc-goi");
  ok("Đã gọi, đã nhắn: ghi đã chốt", await seen(vis(pt, "[data-testid=call-row]", { hasText: "Đã chốt 8.500đ" })));
  await shot(pt, "20-da-goi");
  await pf.goto(BASE + "/cuoc-goi?xem=goi-den");
  ok("Chủ ruộng thấy ai gọi mình", await seen(vis(pf, "[data-testid=call-row]", { hasText: "Vựa Ba Tâm" })));

  // 8. Lô mua ngoài app, chủ ruộng lo xe
  await pt.goto(BASE + "/cho/chot?ngoai=1");
  await vis(pt, "input[name=off_name]").fill("Cô Sáu");
  await vis(pt, "label", { hasText: "Xoài" }).first().click();
  await vis(pt, "input[name=price]").fill("20");
  await btn(pt, "ký").click();
  await vis(pt, "input[name=quantity]").fill("500");
  await btn(pt, /Chủ ruộng/).click();
  await btn(pt, "Ghi vào Đơn mua").click();
  await pt.waitForURL(/cho\/don\/[0-9a-f-]{36}/);
  const D2 = pt.url().split("/").pop().split("?")[0];
  ok("Lô ngoài app", offer("coalesce(farmer_id::text,'-')||'|'||off_name||'|'||quantity_kg", `id='${D2}'`) === "-|Cô Sáu|500.0");
  await vis(pt, "[data-testid=start-weigh]").click();
  await btn(pt, /Cân cả xe/).click();
  const xe = vis(pt, "input[inputmode=decimal]");
  await xe.nth(0).fill("3.120");
  await xe.nth(1).fill("2.600");
  await shot(pt, "21-can-ca-xe");
  await btn(pt, "Ghi xe này").click();
  await btn(pt, "Cân xong").click();
  await btn(pt, "Cân xong, tính tiền").click();
  ok("Cân cả xe, tính tiền luôn", await until(() => offer("status||'|'||final_amount", `id='${D2}'`) === "done|10400000"), offer("status||'|'||coalesce(final_amount,0)", `id='${D2}'`));
  ok("Lô ngoài app chỉ mình thương lái thấy", as(F, `select count(*) from produce_offers where id='${D2}'`) === "0");
  await pt.goto(BASE + "/thu-chi");
  ok("Lô có trong sổ thu chi", await seen(vis(pt, "[data-testid=ledger-item]", { hasText: "Xoài" })));

  // 9. Chủ ruộng lo xe thì mời tìm xe; việc 6 giờ chiều nhắc mai cân
  const L2 = sql(`insert into produce_listings (owner_id, crop, crop_label, quantity_kg, ready_from, commune, lat, lng, note) values ('${F}','lua','Lúa',900,(now() at time zone 'Asia/Ho_Chi_Minh')::date,'Phú Hòa',10.301,105.301,'Lúa khô, xe vô tới ruộng') returning id`);
  await pf.goto(`${BASE}/cho/chot?tin=${L2}&voi=${T}`);
  await vis(pf, "input[name=price]").fill("8");
  await btn(pf, /Tôi lo xe/).click();
  await btn(pf, /Ghi lại, báo/).click();
  ok("Chưa gọi thì nhắc gọi trước", await seen(vis(pf, "[role=alert]", { hasText: "Bạn bấm Gọi hoặc Zalo" })));
  await pf.goto(`${BASE}/cho/${L2}`);
  await vis(pf, "[data-testid=buyer-row] a[href^='tel:']").first().click();
  await vis(pf, "[data-testid=ask-call]").getByRole("link", { name: /Chốt rồi/ }).click();
  await pf.waitForURL(/cho\/chot/);
  await vis(pf, "input[name=price]").fill("8");
  await btn(pf, /^Ngày mai/).click();
  await btn(pf, /Tôi lo xe/).click();
  await btn(pf, /Ghi lại, báo/).click();
  await pf.waitForURL(/cho\/don\/[0-9a-f-]{36}/);
  ok("Chủ ruộng ghi trước cũng được", offer("confirm_by", `listing_id='${L2}'`) === T);
  ok("Chủ ruộng lo xe: có nút tìm xe", await seen(vis(pf, "[data-testid=find-truck]")));
  const day = offer("pickup_date - (now() at time zone 'Asia/Ho_Chi_Minh')::date", `listing_id='${L2}'`);
  const res = await (await fetch(BASE + "/api/cron/chieu", { headers: { authorization: `Bearer ${CRON}` } })).json();
  ok("6 giờ chiều nhắc mai cân, cả hai bên", day === "1" && Number(sql(`select count(*) from notifications where dedupe like 'can:'||(select id from produce_offers where listing_id='${L2}')||'%'`)) === 2, day + JSON.stringify(res));
  await pt.goto(`${BASE}/cho/don/${offer("id", `listing_id='${L2}'`)}`);
  await btn(pt, "Không có chuyện này").click();
  ok("Không có chuyện này thì huỷ", await until(() => ["cancelled", "declined"].includes(offer("status", `listing_id='${L2}'`))), offer("status", `listing_id='${L2}'`));
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Kịch bản chạy hết", false, e.message.split("\n").slice(0, 4).join(" / ") + " " + (e.stack.match(/don-hang\.mjs:(\d+)/g) ?? []).join(","));
  await pt.screenshot({ path: "/tmp/fail-t.png", fullPage: true });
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
