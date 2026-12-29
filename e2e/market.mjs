// Phase 3: chợ nông sản. Thương lái tạo hồ sơ, chủ ruộng đăng bán từ thửa (có ảnh), thương lái gửi giá,
// chủ ruộng đồng ý, giao xong + chấm sao; tin cần mua + báo có hàng; bảng giá; báo cáo + quản trị ẩn tin;
// việc mỗi sáng đóng tin quá ngày; quyền (RLS) chặn đúng vai trò.
// Cần Supabase local có storage-api (không thêm storage-api vào -x), .env.local có SUPABASE_SECRET_KEY, CRON_SECRET.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
import zlib from "node:zlib";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const CRON = process.env.CRON_SECRET ?? "test-cron-secret";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const asUser = (uid, q) =>
  execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);

// Ảnh PNG 40x40 màu vàng lúa, tạo tại chỗ
function png(w = 40, h = 40) {
  const crc = (buf) => {
    let c, k = -1;
    for (const b of buf) { c = (k ^ b) & 0xff; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; k = (k >>> 8) ^ c; }
    return (k ^ -1) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([214, 170, 40], y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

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
async function setRole(p, roleText, name, commune) {
  await p.goto(BASE + "/chon-vai-tro");
  await p.getByRole("button", { name: new RegExp(`^${roleText}`) }).click();
  await p.waitForURL("**/ho-so");
  await p.locator("#full_name:visible").fill(name);
  await p.locator("#commune:visible").fill(commune);
}
let cur;
process.on("uncaughtException", async (e) => {
  console.log(R.join("\n"));
  console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url());
  await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true });
  process.exit(1);
});

// Dọn dữ liệu chợ của lần chạy trước
sql("delete from produce_offers; delete from produce_listings; delete from buy_requests; delete from reports where listing_id is not null or request_id is not null");
sql("delete from notifications where kind in ('new_listing','new_request','offer_new','offer_accepted','offer_declined','offer_cancelled','offer_done')");
sql("update profiles set buy_crops='{}', vehicles='{}', pay_terms='{}', buy_truck=null, buy_truck_kg=null, buy_kind=null, buy_market=null, receive_place=null where phone='84900000002'");
const photosBefore = Number(sql("select count(*) from storage.objects where bucket_id='produce'"));

// 1. Thương lái tạo hồ sơ
const B = await session("0900000002"); cur = B;
await setRole(B, "Chợ, bách hoá", "Vựa lúa Ba Tâm", "Tân Phú");
ok("Nhãn tên cho thương lái", await seen(B.getByText("Tên chợ, siêu thị, bách hoá hoặc người liên hệ")));
await B.locator("label:visible", { hasText: "Lúa" }).first().click();
await B.locator("label:visible", { hasText: "Tiền mặt khi cân" }).click();
await B.locator("#buy_radius_km:visible").fill("40");
await B.locator("#license_no:visible").fill("1801234567");
await B.screenshot({ path: SHOT + "49-ho-so-thuong-lai.png", fullPage: true });
await B.getByRole("button", { name: "Lưu hồ sơ" }).click();
await B.waitForURL("**/ho-so/noi-nhan");
await B.getByRole("button", { name: /^Bách hoá/ }).click();
await B.getByRole("button", { name: "Lưu lại" }).click();
await B.waitForURL("**/ho-so/xe-thu-mua");
await B.getByRole("button", { name: /^Có xe/ }).click();
await B.locator("label:visible", { hasText: "Xe tải" }).click();
await B.getByRole("button", { name: "Lưu lại" }).click();
await B.waitForURL((u) => !u.pathname.includes("xe-thu-mua"));
const bid = sql("select id from profiles where phone='84900000002'");
ok("Lưu hồ sơ thương lái", sql(`select role||'|'||array_to_string(buy_crops,',')||'|'||array_to_string(vehicles,',')||'|'||array_to_string(pay_terms,',')||'|'||buy_radius_km||'|'||license_no from profiles where id='${bid}'`) === "buyer|lua|xe_tai|tien_mat|40|1801234567");
ok("Menu thương lái: Chợ, Đăng, Đơn của tôi", await seen(B.locator("nav[aria-label='Menu chính'] a[href='/cho/cua-toi']")) && (await B.locator("nav[aria-label='Menu chính'] a[href='/dang']").count()) > 0);
sql(`update profiles set lat=10.035, lng=105.785, district='Phong Điền' where id='${bid}'`);

// 2. Chủ ruộng đăng bán từ thửa
const F = await session("0912345678"); cur = F;
if (F.url().includes("chon-vai-tro") || F.url().includes("ho-so")) {
  await setRole(F, "Nông dân", "Chú Tư", "Tân Phú");
  await F.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await F.waitForURL("**/trang-chu");
}
const fid = sql("select id from profiles where phone='84912345678'");
sql(`update profiles set role='farmer', lat=10.031, lng=105.781, district='Phong Điền', is_banned=false where id='${fid}'`);
sql(`delete from plots where owner_id='${fid}' and name like 'test-market%'`);
const PLOT = sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date, lat, lng, price_per_kg, expected_kg, variety) values ('${fid}', 'test-market ruộng sau nhà', 'lua', 3, 'cong', current_date - 90, current_date + 5, 10.031, 105.781, 7200, 2100, '{\\"name\\":\\"OM18\\"}') returning id`).split("\n")[0];
await F.goto(BASE + "/trang-chu");
ok("Lối vào chợ trên menu chủ ruộng", await seen(F.locator("nav[aria-label='Menu chính'] a[href='/cho']")));
await F.goto(BASE + `/ruong-cua-toi/${PLOT}`);
await F.locator(`a[href="/cho/ban?thua=${PLOT}"]:visible`).first().click();
await F.waitForURL(/\/cho\/ban\?thua=/);
ok("Điền sẵn loại", await F.locator("input[name=crop][value=lua]").isChecked());
ok("Điền sẵn giống", (await F.locator("#variety:visible").inputValue()) === "OM18");
ok("Điền sẵn sản lượng (tấn)", (await F.locator("#quantity:visible").inputValue()) === "2,1" && (await F.locator("input[name=qty_unit]").inputValue()) === "tan");
ok("Điền sẵn giá", (await F.locator("#price:visible").inputValue()) === "7,2");
await F.locator("label:visible", { hasText: "VietGAP" }).click();
await F.locator("input[name=photo_pick]").last().setInputFiles({ name: "lua.png", mimeType: "image/png", buffer: png() });
ok("Xem trước ảnh", await seen(F.locator("img[alt='Ảnh 1']")));
await F.locator("textarea[name=note]").fill("test-market lúa khô, xe tải vô tới ruộng");
await F.screenshot({ path: SHOT + "50-dang-ban.png", fullPage: true });
await F.getByRole("button", { name: "Xem lại rồi đăng" }).click();
await F.getByRole("button", { name: "Đăng bán" }).click();
await F.waitForURL(/\/cho\/[0-9a-f-]{36}\?moi=1/);
ok("Đăng xong thấy tin", await seen(F.getByText("Đã đăng bán. Chợ, bách hoá gần bạn sẽ được báo.")));
const LID = sql(`select id from produce_listings where owner_id='${fid}' order by created_at desc limit 1`);
ok("Tin trong DB", sql(`select crop||'|'||crop_label||'|'||variety||'|'||quantity_kg||'|'||price_per_kg||'|'||array_to_string(quality,',')||'|'||cardinality(photos)||'|'||(plot_id='${PLOT}') from produce_listings where id='${LID}'`) === "lua|Lúa|OM18|2100.0|7200|vietgap|1|true");
ok("Ảnh đã lên storage", Number(sql("select count(*) from storage.objects where bucket_id='produce'")) === photosBefore + 1 && sql(`select photos[1] like '${fid}/%' from produce_listings where id='${LID}'`) === "t");
ok("Báo thương lái có hàng mới", sql(`select count(*) from notifications where user_id='${bid}' and kind='new_listing' and url='/cho/${LID}'`) === "1");

// 3. Thương lái xem chợ, gửi giá
cur = B;
await B.goto(BASE + "/cho/loai/lua");
const card = B.locator("article").filter({ hasText: "Lúa, OM18" });
ok("Tin hiện trên chợ, có khoảng cách", await seen(card.getByText(/cây số/)));
await B.screenshot({ path: SHOT + "51-cho.png", fullPage: true });
await card.locator("a").first().click();
await B.waitForURL(`**/cho/${LID}`);
const img = B.locator("img[alt='Ảnh hàng 1']");
await img.waitFor();
ok("Ảnh hàng tải được", await img.evaluate((el) => el.complete && el.naturalWidth > 0));
ok("Có nút gọi chủ ruộng", await seen(B.locator("a[href^='tel:']")));
await B.locator("[data-testid=offer-box] summary:visible").click();
await B.locator("#price:visible").fill("7");
await B.locator("#terms:visible").fill("Độ ẩm dưới 17%, trả tiền mặt khi cân");
await B.screenshot({ path: SHOT + "52-gui-gia.png", fullPage: true });
await B.getByRole("button", { name: "Gửi giá hỏi mua" }).click();
ok("Gửi giá xong", await seen(B.getByText("Đã gửi giá.")));
const OID = sql(`select id from produce_offers where listing_id='${LID}'`);
ok("Đề nghị trong DB", sql(`select status||'|'||price_per_kg||'|'||quantity_kg from produce_offers where id='${OID}'`) === "pending|7000|2100.0");
ok("Báo chủ ruộng có người hỏi mua", sql(`select count(*) from notifications where user_id='${fid}' and kind='offer_new'`) === "1");
ok("Người khác không thấy đề nghị", asUser(sql("select gen_random_uuid()"), `select count(*) from produce_offers`).trim() === "0");

// 4. Chủ ruộng đồng ý
cur = F;
await F.goto(BASE + `/cho/${LID}`);
ok("Chủ tin thấy đề nghị chờ", await seen(F.getByText("(1 chờ bạn trả lời)")));
ok("Thấy thoả thuận chất lượng", await seen(F.getByText(/Độ ẩm dưới 17%/)));
await F.screenshot({ path: SHOT + "53-tra-loi-de-nghi.png", fullPage: true });
await F.getByRole("button", { name: "Đồng ý", exact: true }).click();
await F.waitForTimeout(1200);
ok("Đã chốt", sql(`select status from produce_offers where id='${OID}'`) === "accepted");
ok("Mua đủ số lượng thì tin tự Đã bán", sql(`select status from produce_listings where id='${LID}'`) === "sold");
ok("Báo thương lái đã chốt", sql(`select count(*) from notifications where user_id='${bid}' and kind='offer_accepted'`) === "1");

// 5. Thương lái: đơn của tôi, giao xong, chấm sao
cur = B;
await B.goto(BASE + "/cho/cua-toi");
await B.locator("[data-testid=tab-dang]:visible").click();
const done = B.locator("[data-testid=deal-card]:visible", { hasText: "Lúa OM18" });
ok("Đơn đã chốt nằm trong Đang mua", await seen(done));
await done.getByRole("link", { name: "Mở đơn" }).click();
await B.waitForURL(`**/cho/don/${OID}`);
await B.getByRole("button", { name: "Giao xong, không cân trên app" }).click();
await B.locator("[data-testid=deal-rate]:visible").waitFor();
ok("Đã giao xong", sql(`select status from produce_offers where id='${OID}'`) === "done");
await B.getByRole("button", { name: "5 sao" }).click();
await B.locator("[data-testid=deal-rate] label:visible", { hasText: "Đủ số ký" }).click();
await B.getByRole("button", { name: "Gửi đánh giá" }).click();
await B.waitForTimeout(1200);
ok("Chấm sao chủ ruộng", sql(`select rating_avg||'|'||rating_count from profiles where id='${fid}'`).startsWith("5.0|"));
ok("Không chấm được người chưa mua bán", asUser(bid, `insert into ratings (offer_id, from_id, to_id, stars) values ('${OID}', '${bid}', '${bid}', 5)`).includes("violates"));
await B.screenshot({ path: SHOT + "54-don-cua-toi.png", fullPage: true });

// 6. Thương lái đăng tin cần mua (bao tiêu cả vụ, có yêu cầu chất lượng)
await B.locator("nav[aria-label='Menu chính'] a[href='/dang']:visible").click();
await B.locator("a:visible", { hasText: "Thêm loại cần mua" }).click();
await B.waitForURL("**/cho/can-mua/moi");
await B.locator("label:visible", { hasText: "Lúa" }).first().click();
await B.locator("#quantity:visible").fill("5");
await B.locator("[role=radio]:visible", { hasText: "tấn" }).first().click();
await B.locator("#price_min:visible").fill("7");
await B.locator("#price_max:visible").fill("7,5");
await B.locator("label:visible", { hasText: "Bao tiêu cả vụ" }).click();
await B.locator("label:visible", { hasText: "VietGAP" }).click();
await B.locator("label:visible", { hasText: "Đã ngưng thuốc đủ ngày" }).click();
await B.locator("#quality_note:visible").fill("Độ ẩm dưới 17%, hạt chắc");
await B.screenshot({ path: SHOT + "55-dang-can-mua.png", fullPage: true });
await B.getByRole("button", { name: "Xem lại rồi đăng" }).click();
await B.getByRole("button", { name: "Lên bảng giá" }).click();
await B.waitForURL(/\/cho\/can-mua\/[0-9a-f-]{36}\?moi=1/);
const RID = sql(`select id from buy_requests where buyer_id='${bid}' order by created_at desc limit 1`);
ok("Tin cần mua trong DB", sql(`select quantity_kg||'|'||price_min||'|'||price_max||'|'||frequency||'|'||array_to_string(quality_req,',') from buy_requests where id='${RID}'`) === "5000.0|7000|7500|ca_vu|cach_ly,vietgap");
ok("Báo chủ ruộng đang trồng lúa gần đó", sql(`select count(*) from notifications where user_id='${fid}' and kind='new_request' and url='/cho/can-mua/${RID}'`) === "1");

// 7. Chủ ruộng thấy nơi thu mua, chào hàng từ thửa của mình
cur = F;
await F.goto(BASE + "/cho/can-mua");
await F.waitForURL("**/cho/thu-mua");
ok("Đánh dấu loại đang trồng", await seen(F.locator("[data-testid=crop-pick]:visible", { hasText: "Bạn trồng" })));
const place = F.locator("[data-testid=place-card]:visible", { hasText: "7.500đ" });
ok("Nơi thu mua có nhãn và giá", await seen(place.filter({ hasText: "Bách hoá" })));
await F.screenshot({ path: SHOT + "56-noi-thu-mua.png", fullPage: true });
await place.first().click();
await F.waitForURL(`**/cho/thu-mua/${bid}`);
await F.getByRole("link", { name: /Chào hàng của tôi/ }).click();
await F.waitForURL(`**/cho/can-mua/${RID}`);
await F.locator("#quantity:visible").fill("3");
await F.locator("[data-testid=send-offer] [role=radio]:visible", { hasText: "tấn" }).click();
await F.locator("#terms:visible").fill("Có giấy VietGAP, cân tại ruộng");
await F.getByRole("button", { name: "Gửi lời chào hàng" }).click();
await F.waitForURL(/cho\/chao\/[0-9a-f-]{36}/);
const O2 = sql(`select id from produce_offers where request_id='${RID}'`);
ok("Lời chào trong DB, gắn thửa", sql(`select status||'|'||price_per_kg||'|'||quantity_kg||'|'||(from_id='${fid}')||'|'||(plot_id='${PLOT}') from produce_offers where id='${O2}'`) === "pending|7500|3000.0|true|true");
// Sửa thì đổi lời chào cũ, không tạo mới
await F.getByRole("link", { name: "Sửa giá, số ký, hình" }).click();
await F.locator("#price:visible").fill("7,4");
await F.getByRole("button", { name: "Lưu lời chào" }).click();
await F.waitForURL(/cho\/chao\//);
ok("Sửa lời chào đang chờ, số ký giữ nguyên", sql(`select count(*)||'|'||max(price_per_kg)||'|'||max(quantity_kg) from produce_offers where request_id='${RID}'`) === "1|7400|3000.0");

// 8. Bên mua coi hàng, không nhận, ghi lý do
cur = B;
await B.goto(BASE + `/cho/can-mua/${RID}`);
ok("Bên mua thấy lời chào, tổng sản lượng", await seen(B.getByText("(1 chờ, tổng 3 tấn)", { exact: false }).filter({ visible: true })));
await B.goto(BASE + `/cho/chao/${O2}`);
await B.locator("[data-testid=check-panel] button:visible", { hasText: "Không nhận" }).first().click();
await B.locator("[data-testid=check-item]:visible", { hasText: "VietGAP" }).click();
await B.locator("[data-testid=check-panel] textarea[name=note]:visible").fill("Lúa còn ướt");
await B.getByRole("button", { name: "Báo không nhận" }).click();
await seen(B.locator("[data-testid=declined]:visible"));
ok("Không nhận, có lý do", sql(`select status||'|'||check_state||'|'||array_to_string(check_miss,',')||'|'||check_note from produce_offers where id='${O2}'`) === "declined|khong|vietgap|Lúa còn ướt");
ok("Báo chủ ruộng kèm lý do", sql(`select count(*) from notifications where user_id='${fid}' and kind='offer_declined' and body like '%Lúa còn ướt%'`) === "1");

// 9. Quyền theo vai trò
ok("Thương lái không đăng bán được", asUser(bid, `insert into produce_listings (owner_id, crop, crop_label, quantity_kg, ready_from, commune) values ('${bid}', 'lua', 'Lúa', 10, current_date, 'X')`).includes("row-level security"));
ok("Chủ ruộng không đăng cần mua được", asUser(fid, `insert into buy_requests (buyer_id, crop, crop_label, quantity_kg, need_from, commune) values ('${fid}', 'lua', 'Lúa', 10, current_date, 'X')`).includes("row-level security"));
ok("Chủ ruộng không hỏi mua được", asUser(fid, `select make_offer('${LID}', 7000, 10, current_date, '')`).includes("not_buyer"));
ok("Không tự đổi tin thành Đã ẩn", asUser(fid, `update produce_listings set status='hidden' where id='${LID}'`).includes("row-level security"));
ok("Không tải ảnh vào thư mục người khác", asUser(fid, `insert into storage.objects (bucket_id, name) values ('produce', '${bid}/x.jpg')`).includes("row-level security"));

// 10. Báo cáo + quản trị ẩn tin cần mua
cur = F;
await F.goto(BASE + `/cho/can-mua/${RID}`);
await F.getByText("Báo tin xấu").click();
await F.getByText("Hẹn mua rồi ép giá, bỏ hàng").click();
await F.getByRole("button", { name: "Gửi cho ban quản trị" }).click();
ok("Báo cáo tin cần mua", await seen(F.getByText(/Đã gửi rồi/)));
ok("Báo cáo trong DB", sql(`select reason_code from reports where request_id='${RID}'`) === "ep_gia");
sql(`update profiles set is_admin=true where id='${fid}'`);
await F.goto(BASE + "/quan-tri");
ok("Số liệu chợ", await seen(F.getByText(/Chợ nông sản 30 ngày/)));
const rep = F.locator("article").filter({ hasText: "Tin cần mua · 1 báo cáo" });
ok("Báo cáo hiện trong quản trị", await seen(rep));
await F.screenshot({ path: SHOT + "57-quan-tri-cho.png", fullPage: true });
await rep.getByRole("button", { name: "Ẩn tin" }).click();
await F.waitForTimeout(1200);
ok("Ẩn tin cần mua", sql(`select status from buy_requests where id='${RID}'`) === "hidden");
ok("Báo cáo đã xử lý", sql(`select resolution from reports where request_id='${RID}'`) === "hidden");
sql(`update profiles set is_admin=false where id='${fid}'`);

// 11. Việc mỗi sáng: tin bán quá ngày, đề nghị quá 7 ngày
const OLD = sql(`insert into produce_listings (owner_id, crop, crop_label, quantity_kg, ready_from, ready_to, commune) values ('${fid}', 'xoai', 'Xoài', 500, current_date - 20, current_date - 1, 'Tân Phú') returning id`).split("\n")[0];
const OLDO = sql(`insert into produce_offers (listing_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, created_at) values ('${OLD}', '${bid}', '${fid}', '${bid}', '${fid}', 20000, 100, current_date, now() - interval '8 days') returning id`).split("\n")[0];
const res = await fetch(BASE + "/api/cron/hang-ngay", { headers: { authorization: `Bearer ${CRON}` } });
const body = await res.json().catch(() => ({}));
ok("Cron chạy việc chợ", res.status === 200 && body.market?.listings_expired >= 1, JSON.stringify(body.market));
ok("Tin quá ngày hết hạn", sql(`select status from produce_listings where id='${OLD}'`) === "expired");
ok("Đề nghị quá 7 ngày hết hạn", sql(`select status from produce_offers where id='${OLDO}'`) === "expired");

// 12. Người làm vào chợ: xem được, không gửi giá
const W = await session("0987654321"); cur = W;
const wrole = sql("select role from profiles where phone='84987654321'");
if (wrole !== "worker") { await setRole(W, "Người làm thuê", "Anh Bảy", "Tân Phú"); await W.getByText("Hái rau").click(); await W.getByRole("button", { name: "Lưu hồ sơ" }).click(); await W.waitForURL("**/trang-chu"); }
sql(`update produce_listings set status='open' where id='${LID}'`);
await W.goto(BASE + `/cho/${LID}`);
ok("Người làm xem được tin bán", await seen(W.getByText("Lúa, OM18")));
ok("Người làm không có ô gửi giá", (await W.locator("#pickup_date").count()) === 0 && (await seen(W.getByText(/Đổi sang “Chợ, bách hoá”/))));

ok("Không có lỗi JS trên trang", errs.length === 0, errs.slice(0, 3).join(" | "));
await b.close();
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
