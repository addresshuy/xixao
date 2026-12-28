// Nơi thu mua: bà con xem chợ, siêu thị, bách hoá, vựa lớn đang mua gì, giá bao nhiêu; chào hàng kèm thửa ruộng, hình;
// bên mua hẹn coi hàng, kiểm, trả giá; chủ ruộng đồng ý; giao xong hai bên đánh giá nhau. Kèm quyền xem (RLS).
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
// Hình lô hàng để thử: dùng hình cây có sẵn trong app
const HANH = process.env.TEST_PHOTO ?? "public/nong-san/hanh_la/3.webp";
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
  await p.screenshot({ path: `${SHOT}thu-mua-${n}.png`, fullPage: true });
};
const btn = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();

const pt = await session("0900000002");
const pf = await session("0900000001");
const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const F = id("84900000001"), T = id("84900000002");
const ALL = `'${F}','${T}'`;
const cols = "role, full_name, commune, district, lat, lng, vehicles, pay_terms, buy_crops, buy_radius_km, buy_truck, buy_kind, buy_market, receive_place, receive_hours, haul_on, rating_avg, rating_count";
const saved = sql(`select json_agg(row_to_json(p)) from (select id, ${cols} from profiles where id in (${ALL})) p`);
const EXTRA = [
  ["00000000-0000-4000-8000-00000000c001", "84999000001", "Bình Minh", "cho_dau_moi", null, "Thoại Sơn", 10.33, 105.36],
  ["00000000-0000-4000-8000-00000000c002", "84999000002", "Cô Ba", "bach_hoa", null, "Thoại Sơn", 10.31, 105.31],
  ["00000000-0000-4000-8000-00000000c003", "84999000003", "Ba Tâm", "thuong_lai", "Chợ đầu mối Bình Minh", "Châu Thành", 10.40, 105.35],
  ["00000000-0000-4000-8000-00000000c004", "84999000004", "Người gom lẻ", null, null, "Thoại Sơn", 10.30, 105.30],
];
const clean = () =>
  sql(`delete from auth.users where id in (${EXTRA.map((x) => `'${x[0]}'`).join()});
       delete from produce_offers where buyer_id='${T}'; delete from buy_requests where buyer_id='${T}';
       delete from plots where owner_id='${F}' and name in ('Liếp hành sau nhà','Liếp hành bờ kinh');
       delete from notifications where user_id in (${ALL}) and kind in ('deal','offer_new','offer_accepted','offer_declined','offer_done','new_request');`);
clean();
sql(`update profiles set role='farmer', full_name='Chú Bảy Lợi', commune='Phú Hòa', district='Thoại Sơn', lat=10.30, lng=105.30, haul_on=false where id='${F}';
     update profiles set role='buyer', full_name='An Phú', commune='Long Xuyên', district='Long Xuyên', lat=10.38, lng=105.43, vehicles='{xe_tai}', pay_terms='{chuyen_khoan}', buy_crops='{}', buy_radius_km=60, buy_truck=true, buy_kind='sieu_thi', buy_market=null, receive_place='Kho rau An Phú, cổng số 2', receive_hours='2 giờ tới 5 giờ sáng', haul_on=false where id='${T}';`);
for (const [u, ph, nm, k, mk, d, la, ln] of EXTRA)
  sql(`insert into auth.users (id, phone, aud, role) values ('${u}','${ph}','authenticated','authenticated');
       insert into profiles (id, phone) values ('${u}','${ph}') on conflict (id) do nothing;
       update profiles set role='buyer', full_name='${nm}', buy_kind=${k ? `'${k}'` : "null"}, buy_market=${mk ? `'${mk}'` : "null"}, commune='Phú Hòa', district='${d}', lat=${la}, lng=${ln}, buy_truck=${k !== "bach_hoa"} where id='${u}';
       insert into buy_requests (buyer_id, crop, crop_label, quantity_kg, price_min, price_max, need_from, frequency, commune, lat, lng) values
         ('${u}','khac','Hành lá',${k === "cho_dau_moi" ? 2000 : 80},${{ cho_dau_moi: 19000, bach_hoa: 22000, thuong_lai: 16000 }[k] ?? 15000},null,current_date,'hang_ngay','Phú Hòa',${la},${ln})`);
const plus = (n) => sql(`select (now() at time zone 'Asia/Ho_Chi_Minh')::date + ${n}`);
const plot = (name, from, seed) => sql(`insert into plots (owner_id, name, crop, crop_name, start_date, harvest_date, expected_kg, variety, lat, lng, seed_from, seed_times, seed_kg) values ('${F}','${name}','khac','Hành lá','${plus(from)}','${plus(3)}',400,'{"name":"Hành hương"}',10.301,105.301,${seed}) returning id`).split("\n")[0];
const P = plot("Liếp hành sau nhà", -45, "'Trại giống huyện Bình Tân',1,300");
sql(`insert into plot_inputs (plot_id, owner_id, kind, item, item_label, qty, unit, phi_days, used_on, public) values ('${P}','${F}','phan','npk','Phân NPK 16-16-8',20,'kg',0,'${plus(-30)}',true), ('${P}','${F}','thuoc','abc','Thuốc trừ sâu A',1,'chai',7,'${plus(-15)}',true)`);
const col = (o, c) => sql(`select ${c} from produce_offers where id='${o}'`);
const notes = (u, like) => Number(sql(`select count(*) from notifications where user_id='${u}' and (title like '%${like}%' or body like '%${like}%')`));

try {
  // 1. Bên mua ghi bảng giá, sửa giá tại quầy
  await pt.goto(BASE + "/thu-mua");
  ok("Quầy có tên dễ nhận", await seen(vis(pt, "h1", { hasText: "Siêu thị An Phú, Long Xuyên" })));
  await vis(pt, "a", { hasText: "Thêm loại cần mua" }).click();
  await pt.waitForURL(/can-mua\/moi/);
  await vis(pt, "label", { hasText: "Loại khác" }).click();
  await vis(pt, "input[name=crop_other]").fill("Hành lá");
  await vis(pt, "input[name=quantity]").fill("300");
  await vis(pt, "label", { hasText: "Đã ngưng thuốc đủ ngày" }).click();
  await vis(pt, "#quality_note").fill("Gốc to, lá xanh, không dập");
  await btn(pt, /Xem lại rồi đăng/).click();
  await btn(pt, "Lên bảng giá").click();
  ok("Chưa ghi giá thì nhắc", await seen(pt.getByText("Bạn ghi giá mua để bà con biết").filter({ visible: true })));
  await btn(pt, /Sửa/).click();
  await vis(pt, "input[name=price_min]").fill("20");
  await vis(pt, "input[name=price_max]").fill("24");
  await shot(pt, "01-ghi-loai-can-mua");
  await btn(pt, /Xem lại rồi đăng/).click();
  await btn(pt, "Lên bảng giá").click();
  await pt.waitForURL(/can-mua\/[0-9a-f-]{36}/);
  // Thêm loại thứ hai ngay sau đó: form phải trống, không còn loại vừa đăng
  await vis(pt, "a", { hasText: "Quầy" }).first().click();
  await vis(pt, "a", { hasText: "Thêm loại cần mua" }).click();
  await pt.waitForURL(/can-mua\/moi/);
  await vis(pt, "input[name=quantity]").waitFor({ timeout: 5000 }).catch(() => {});
  ok("Thêm loại nữa thì form mới, trống", (await vis(pt, "input[name=quantity]").count()) === 1 && (await vis(pt, "input[name=quantity]").inputValue()) === "" && (await vis(pt, "input[name=price_min]").inputValue()) === "");
  const Q = sql(`select id from buy_requests where buyer_id='${T}'`);
  ok("Báo chủ ruộng đang trồng hành", await until(() => notes(F, "Cần mua Hành lá") >= 1));
  sql(`update buy_requests set price_at=now()-interval '3 days' where id='${Q}'`);
  await pt.goto(BASE + "/thu-mua");
  await btn(pt, /Giá vẫn như cũ/).click();
  ok("Bấm một cái là giá hôm nay", await until(() => sql(`select price_at > now()-interval '1 minute' from buy_requests where id='${Q}'`) === "t"));
  await vis(pt, "input[aria-label='Giá cao nhất Hành lá']").fill("25");
  await btn(pt, "Lưu giá").click();
  ok("Sửa giá ngay trên quầy", await until(() => sql(`select price_min||'|'||price_max from buy_requests where id='${Q}'`) === "20000|25000"));

  // 2. Bà con xem nơi thu mua
  await pf.goto(BASE + "/cho");
  await vis(pf, "a", { hasText: "Nơi thu mua" }).first().click();
  await pf.waitForURL(/cho\/thu-mua/);
  await vis(pf, "[data-testid=place-card]").first().waitFor();
  const names = await vis(pf, "[data-testid=place-card] b.block").allInnerTexts();
  ok("Tên có loại, tên riêng, huyện", ["Siêu thị An Phú, Long Xuyên", "Bách hoá Cô Ba, Thoại Sơn", "Chợ đầu mối Bình Minh, Thoại Sơn", "Vựa lớn Ba Tâm, Châu Thành"].every((n) => names.includes(n)), names.join(" | "));
  ok("Người gom lẻ chưa khai không hiện", !names.some((n) => n.includes("gom lẻ")));
  await shot(pf, "02-noi-thu-mua");
  await vis(pf, "[data-testid=crop-pick]", { hasText: "Hành lá" }).click();
  await pf.waitForURL(/loai=/);
  ok("Xem một loại thì giá cao đứng trước", await seen(pf.getByText("Ai mua hành lá? Giá cao trước").filter({ visible: true })) && (await vis(pf, "[data-testid=place-card]").first().innerText()).includes("An Phú"));
  await vis(pf, "[data-testid=place-card]", { hasText: "An Phú" }).click();
  await pf.waitForURL(new RegExp(`thu-mua/${T}`));
  ok("Trang nơi mua có bảng giá", await seen(vis(pf, "[data-testid=place-item]", { hasText: "20.000đ tới 25.000đ" })));
  await shot(pf, "03-trang-sieu-thi");

  // 3. Chào hàng
  await vis(pf, "a", { hasText: "Chào hàng của tôi" }).click();
  await vis(pf, "[data-testid=send-offer]").waitFor();
  ok("Điền sẵn sản lượng của thửa", (await vis(pf, "input[name=quantity]").inputValue()) === "400" && (await vis(pf, "input[name=price]").inputValue()) === "25");
  await vis(pf, "input[name=price]").fill("27");
  await pf.locator("[data-testid=send-offer] input[type=file]").setInputFiles(HANH);
  await vis(pf, "[data-testid=send-offer] img").first().waitFor();
  await vis(pf, "#terms").fill("Hành mới nhổ, gốc trắng to");
  await shot(pf, "04-chao-hang");
  await btn(pf, /Gửi lời chào hàng/).click();
  await pf.waitForURL(/cho\/chao\/[0-9a-f-]{36}/);
  const O = sql(`select id from produce_offers where request_id='${Q}'`);
  ok("Lời chào gắn thửa, có hình", col(O, "price_per_kg||'|'||quantity_kg||'|'||cardinality(photos)||'|'||(plot_id='" + P + "')") === "27000|400.0|1|true");
  ok("Bên mua được báo", notes(T, "chào hàng") === 1);
  await vis(pf, "[data-testid=lot-photos] img").first().waitFor();
  await shot(pf, "05-da-chao");

  // 4. Quyền
  ok("Người ngoài không coi được thửa, lời chào", as(EXTRA[1][0], `select coalesce(offer_plot('${O}')::text,'không')`) === "không" && as(EXTRA[1][0], `select count(*) from produce_offers where id='${O}'`) === "0");
  ok("Người khác không chốt thay", as(EXTRA[1][0], `select check_offer('${O}','dat',null,null,'{}',null,1000,1,'${plus(1)}','buyer')`) === "not_yours" && as(F, `select check_offer('${O}','dat',null,null,'{}',null,99000,400,'${plus(1)}','buyer')`) === "not_yours");
  ok("Không gắn thửa hay hình của người khác", as(F, `select send_offer('${Q}',20000,10,'${plus(1)}','', '${P}', array['${T}/x.jpg'])`) === "bad" && as(F, `select send_offer('${Q}',20000,10,'${plus(1)}','', gen_random_uuid(), '{}')`) === "bad");
  ok("Không nhận phải có lý do", as(T, `select check_offer('${O}','khong',null,null,'{}',' ',null,null,null,null)`) === "no_reason");

  // 5. Bên mua coi giống, lịch sử trồng, hẹn coi hàng
  await pt.goto(BASE + "/thu-mua");
  ok("Quầy hiện lời chào", await seen(vis(pt, "[data-testid=stall-offers]", { hasText: "Chú Bảy Lợi" })) && await seen(vis(pt, "[data-testid=my-item]", { hasText: "1 người chào, tổng 400 ký" })));
  await shot(pt, "06-quay-thu-mua");
  await vis(pt, "[data-testid=offer-card]").first().click();
  await pt.waitForURL(/cho\/chao/);
  ok("Thấy giống, lịch sử trồng", await seen(vis(pt, "[data-testid=seed-part]", { hasText: "Trại giống huyện Bình Tân" })) && await seen(vis(pt, "[data-testid=farm-diary]", { hasText: "Phân NPK 16-16-8" })));
  ok("Báo cao hơn giá ghi", await seen(pt.getByText("Cao hơn giá bạn ghi 2.000đ").filter({ visible: true })));
  await vis(pt, "[data-testid=check-panel] input[name=note]").fill("Khoảng 7 giờ sáng");
  await shot(pt, "07-ben-mua-coi-lo-hang");
  await btn(pt, "Hẹn ngày coi hàng").click();
  ok("Hẹn coi hàng, báo chủ ruộng", await until(() => col(O, "check_state") === "hen") && notes(F, "hẹn coi hàng") === 1);
  await pf.goto(`${BASE}/cho/chao/${O}`);
  ok("Chủ ruộng thấy ngày hẹn", await seen(vis(pf, "[data-testid=check-date]", { hasText: "Siêu thị An Phú, Long Xuyên tới ruộng coi" })));

  // 6. Kiểm rồi trả giá khác: chủ ruộng phải đồng ý
  await pt.reload();
  await vis(pt, "[data-testid=check-item]").waitFor();
  await vis(pt, "[data-testid=check-panel] input[name=price]").fill("26");
  await vis(pt, "[data-testid=check-panel] input[name=note]").fill("Gốc đẹp, lá hơi ngắn");
  await shot(pt, "08-kiem-hang-chot-gia");
  await btn(pt, "Chốt giá này").click();
  await pt.waitForURL(/cho\/don\//);
  ok("Giá khác thì chờ chủ ruộng", col(O, "status||'|'||price_per_kg||'|'||ask_price||'|'||(confirm_by=farmer_id)") === "accepted|26000|27000|true" && notes(F, "coi hàng rồi, trả 26.000đ") === 1);
  await pf.goto(`${BASE}/cho/don/${O}`);
  ok("Chủ ruộng được hỏi bán không", await seen(vis(pf, "[data-testid=confirm-deal]", { hasText: "Bạn có bán không?" })));
  await shot(pf, "09-chu-ruong-tra-loi-gia");
  await btn(pf, /Đồng ý bán/).click();
  ok("Đồng ý là chốt", await until(() => col(O, "coalesce(confirm_by::text,'-')") === "-"));
  ok("Đơn ghi kết quả kiểm hàng", await seen(vis(pf, "[data-testid=deal-check]", { hasText: "Lúc chào 27.000đ, chốt 26.000đ" })));

  // 7. Giao xong, đánh giá hai bên
  ok("Chưa giao thì chưa đánh giá được", /violates/.test(as(F, `insert into ratings (offer_id, from_id, to_id, stars) values ('${O}','${F}','${T}',5)`)));
  await btn(pf, /Giao xong, không cân trên app/).click();
  await vis(pf, "[data-testid=deal-rate]").waitFor();
  await btn(pf, "5 sao").click();
  await vis(pf, "[data-testid=deal-rate] label", { hasText: "Đúng giá đã chốt" }).click();
  await vis(pf, "[data-testid=deal-rate] label", { hasText: "Cân đúng" }).click();
  await vis(pf, "input[name=comment]").fill("Coi hàng kỹ, nói sao mua vậy");
  await shot(pf, "10-danh-gia-ben-mua");
  await btn(pf, "Gửi đánh giá").click();
  ok("Lưu đánh giá bên mua", await until(() => sql(`select stars||'|'||array_to_string(tags,',') from ratings where offer_id='${O}' and to_id='${T}'`) === "5|dung_gia,can_dung"));
  await pt.reload();
  await btn(pt, "4 sao").click();
  await vis(pt, "[data-testid=deal-rate] label", { hasText: "Hàng đúng như lời" }).click();
  await btn(pt, "Gửi đánh giá").click();
  ok("Lưu đánh giá bên bán", await until(() => sql(`select stars||'|'||array_to_string(tags,',') from ratings where offer_id='${O}' and to_id='${F}'`) === "4|hang_dung_loi"));
  ok("Không ghi điều lạ vào đánh giá", /violates/.test(as(F, `update ratings set tags='{abc}' where offer_id='${O}' and from_id='${F}'`)));
  await pf.goto(`${BASE}/cho/thu-mua/${T}`);
  ok("Trang nơi mua có đánh giá", await seen(vis(pf, "[data-testid=trade-reviews]", { hasText: "Đúng giá đã chốt: 1" })) && (await vis(pf, "[data-testid=trade-reviews]").innerText()).includes("1 đơn với 1 bà con"));
  await shot(pf, "11-danh-gia-tren-trang");

  // 8. Đúng giá thì chốt luôn; không nhận thì chủ ruộng biết vì sao
  as(F, `select send_offer('${Q}',22000,100,'${plus(2)}','', null, '{}')`);
  const O2 = sql(`select id from produce_offers where request_id='${Q}' and status='pending'`);
  ok("Yêu cầu lạ thì không nhận", as(T, `select check_offer('${O2}','khong',null,null,'{ocop}',null,null,null,null,null)`) === "bad");
  ok("Đúng giá chào là chốt luôn", as(T, `select check_offer('${O2}','dat',null,null,'{}',null,22000,100,'${plus(2)}','buyer')`) === "ok" && col(O2, "status||coalesce(confirm_by::text,'-')") === "accepted-" && notes(F, "đã đồng ý") === 1);
  as(F, `select send_offer('${Q}',21000,50,'${plus(2)}','', '${P}', '{}')`);
  const O3 = sql(`select id from produce_offers where request_id='${Q}' and status='pending'`);
  await pt.goto(`${BASE}/cho/chao/${O3}`);
  await btn(pt, "Không nhận").click();
  await vis(pt, "[data-testid=check-item]").first().click();
  await vis(pt, "textarea[name=note]").fill("Lá vàng nhiều, gốc nhỏ");
  await btn(pt, "Báo không nhận").click();
  ok("Không nhận kèm lý do", await until(() => col(O3, "status||'|'||check_note") === "declined|Lá vàng nhiều, gốc nhỏ") && notes(F, "Lá vàng nhiều") === 1);
  await pf.goto(`${BASE}/cho/chao/${O3}`);
  ok("Chủ ruộng thấy chưa đạt chỗ nào", await seen(vis(pf, "[data-testid=declined]", { hasText: "Chưa đạt: Đã ngưng thuốc đủ ngày" })));
  await shot(pf, "12-khong-nhan-vi-sao");

  // 9. Màn thương lái cũ đã ẩn; tài khoản chưa khai loại vẫn vào được quầy, đơn cũ còn nguyên
  await pt.goto(BASE + "/trang-chu");
  ok("Tin xóm không còn màn thương lái cũ", await seen(vis(pt, "[data-testid=to-stall]")) && (await pt.locator("[data-testid=buyer-prices]").count()) === 0);
  sql(`update profiles set buy_kind=null where id='${T}'`);
  await pt.goto(BASE + "/thu-mua");
  ok("Chưa khai loại thì được hỏi", await seen(vis(pt, "[data-testid=ask-kind]")));
  await pt.goto(BASE + "/cho/cua-toi?tab=dang");
  ok("Đơn đang làm vẫn mở được", await seen(vis(pt, "[data-testid=deal-card]", { hasText: "100 ký" })));
} catch (e) {
  R.push("ERROR " + e.message.slice(0, 400));
  for (const [n, p] of [["t", pt], ["f", pf]]) await p.screenshot({ path: `${SHOT}thu-mua-loi-${n}.png` }).catch(() => {});
} finally {
  clean();
  sql(`update profiles p set (${cols}) = (select ${cols.split(", ").map((c) => "r." + c).join(", ")} from json_populate_recordset(null::profiles, $j$${saved}$j$) r where r.id = p.id) where p.id in (${ALL})`);
  await b.close();
}
ok("Không lỗi trên trang", errs.length === 0, errs.join(" | ").slice(0, 300));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
