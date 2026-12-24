// Báo nhanh: đăng tin (nước mặn, sâu bệnh, giá rớt), hàng xóm xác nhận đủ 3 nhà → báo rộng 10 km,
// gộp số đo độ mặn gần nhau, bảng độ mặn theo ấp, nối với "🚨 Gần bạn" trên thửa và bảng giá tham khảo.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB}`, { input: q }).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];

const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const F = id("84912345678"); // nông dân báo tin (10.30, 105.90), admin
const W = id("84987654321"); // cách ~1,5 km
const E = id("84900000001"); // cách ~3 km
const B = id("84900000002"); // dời ra ~9 km: chỉ nhận tin đã xác nhận
const saved = sql(`select lat || ',' || lng from profiles where id='${B}'`);
const savedE = sql(`select lat || ',' || lng from profiles where id='${E}'`);
const clean = () => {
  sql(`delete from alerts where author_id in ('${F}','${W}','${E}','${B}');
       delete from notifications where kind='alert';
       delete from plots where name like 'test-bao%';
       delete from price_reports where author_id='${F}' and crop='lua' and created_at > now() - interval '1 hour';`);
};
clean();
sql(`update profiles set lat=10.36, lng=105.96 where id='${B}'`);
sql(`update profiles set lat=10.315, lng=105.915 where id='${E}'`); // ~2,3 km: số đo trong 3 km thì gộp
sql(`update profiles set lat=10.30, lng=105.90, commune='Tân Phú' where id='${F}'`);
sql(`update profiles set lat=10.31, lng=105.91, notify_new_jobs=true where id='${W}'`);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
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
  await p.waitForURL(/trang-chu|chon-vai-tro|ho-so/);
  return p;
}
const vis = (p, s, o) => p.locator(`${s}:visible`, o);
const kind = (p, label) => vis(p, "[data-testid=alert-kinds] button", { hasText: label }).click();
const body = (p, t) => vis(p, "textarea[name=body]").fill(t);
const send = (p) => vis(p, "button", { hasText: "Báo:" }).click();
const alertId = (url) => url.match(/bao-nhanh\/([0-9a-f-]{36})/)?.[1];

try {
  const pf = await session("0912345678");
  await pf.goto(BASE + "/dang");
  ok("Nút ＋ có Báo nhanh", await vis(pf, "a[href='/bao-nhanh/moi']").count() === 1);

  // 1. Nước mặn 2,5‰
  await pf.goto(BASE + "/bao-nhanh/moi");
  ok("7 loại tin (có nước lên, nước xuống)", (await vis(pf, "[data-testid=alert-kinds] button").count()) === 7);
  await kind(pf, "Mất trộm");
  ok("Mất trộm: nhắc không ghi tên người bị nghi", await vis(pf, "[data-testid=theft-note]").count() === 1);
  await kind(pf, "Nước mặn");
  await vis(pf, "#measure").fill("2,5");
  await body(pf, "test-bao Nước kênh lên mặn, đừng lấy nước chiều nay");
  await send(pf);
  await pf.waitForURL(/bao-nhanh\/[0-9a-f-]{36}\?moi=1/);
  const A = alertId(pf.url());
  await pf.getByText("Mới 1 nhà báo").locator("visible=true").first().waitFor().catch(() => {});
  ok("Đăng xong mở trang tin, ghi đã báo 5 km", (await vis(pf, "[role=status]").innerText()).includes("5 cây số"));
  ok("Tin mới ghi mấy nhà báo", (await vis(pf, "main").innerText()).includes("Mới 1 nhà báo"));
  ok("Người báo không tự xác nhận", (await vis(pf, "[data-testid=vote-form]").count()) === 0);
  const notified = (dedupe) => sql(`select string_agg(user_id::text, ',' order by user_id) from notifications where dedupe='${dedupe}'`);
  let n = notified(`alert:${A}`);
  ok("Báo hàng xóm trong 5 cây số", n.includes(W) && n.includes(E), n);
  ok("Không báo người ở 9 km, không báo người đăng", !n.includes(B) && !n.includes(F), n);

  // 2. Nhà E đo 3,1‰ gần đó → gộp vào tin trên
  const pe = await session("0900000001");
  await pe.goto(BASE + "/bao-nhanh/moi?loai=man");
  ok("?loai=man chọn sẵn ô nước mặn", (await vis(pe, "[data-testid=alert-kinds] button[aria-pressed=true]").innerText()).includes("Nước mặn"));
  await vis(pe, "#measure").fill("3,1");
  await send(pe);
  await pe.waitForURL(/\?gop=1/);
  ok("Số đo gần nhau gộp vào tin có sẵn", alertId(pe.url()) === A, pe.url());
  ok("Gộp = 1 nhà xác nhận (2/3)", sql(`select yes_count from alerts where id='${A}'`) === "2");

  // 3. Nhà W xác nhận → đủ 3 nhà
  const pw = await session("0987654321");
  await pw.goto(BASE + "/trang-chu");
  ok("Trang chủ hiện tin báo nhanh quanh đây", (await vis(pw, "[data-testid=info-row]").innerText()).includes("2,8 phần ngàn"));
  await pw.goto(`${BASE}/bao-nhanh/${A}`);
  await vis(pw, "input[name=measure]").fill("2");
  await vis(pw, "button", { hasText: "Chỗ tôi cũng vậy" }).click();
  await vis(pw, "main", { hasText: "3 nhà cùng báo" }).waitFor();
  ok("Đủ 3 nhà → Đã xác nhận", sql(`select status || yes_count from alerts where id='${A}'`) === "confirmed3");
  ok("Tin xác nhận được kéo dài 72 giờ", sql(`select expires_at > now() + interval '71 hours' from alerts where id='${A}'`) === "t");
  n = notified(`alert-ok:${A}`);
  ok("Báo người đăng tin đã xác nhận", sql(`select count(*) from notifications where user_id='${F}' and url='/bao-nhanh/${A}' and title like '%đã được xác nhận%'`) === "1");
  ok("Báo rộng 10 km (người ở 9 km)", n.includes(B), n);
  ok("Không báo lại người đã xác nhận", !n.includes(W) && !n.includes(E), n);
  await vis(pw, "button", { hasText: "Chỗ tôi không thấy" }).click();
  await vis(pw, "[data-testid=alert-counts]", { hasText: "1 không thấy" }).waitFor();
  ok("Đổi ý: không thấy", sql(`select yes_count || '/' || no_count from alerts where id='${A}'`) === "2/1");
  await vis(pw, "button", { hasText: "Chỗ tôi cũng vậy" }).click();
  await vis(pw, "[data-testid=alert-counts]", { hasText: "0 không thấy" }).waitFor();

  // 4. Người ở 9 km không xác nhận được
  const pb = await session("0900000002");
  await pb.goto(`${BASE}/bao-nhanh/${A}`);
  ok("Ở xa không có nút xác nhận", (await vis(pb, "main").innerText()).includes("Chỉ bà con trong 5 cây số") && (await vis(pb, "[data-testid=vote-form]").count()) === 0);
  await pb.goto(BASE + "/bao-nhanh");
  ok("Tin đã xác nhận hiện cho người ở 9 km", (await vis(pb, "[data-testid=alert-list]").innerText()).includes("test-bao Nước kênh"));

  // 5. Bảng độ mặn
  await pf.goto(BASE + "/bao-nhanh/do-man");
  const board = await vis(pf, "[data-testid=salt-board]").innerText();
  ok("Bảng độ mặn: trung bình 2,5 · 3,1 · 2 = 2,5 phần ngàn", board.includes("2,5 phần ngàn"), board);
  ok("Trên 2‰: đừng lấy nước tưới lúa", board.includes("Đừng lấy nước tưới lúa"), board);
  ok("Đếm 3 lần đo", board.includes("3 lần đo"), board);

  // 6. Sâu bệnh → 🚨 Gần bạn trên thửa lúa của E
  const P = sql(`insert into plots (owner_id, name, crop, start_date, harvest_date) values ('${E}','test-bao lúa','lua',current_date-30,current_date+60) returning id`);
  await pf.goto(BASE + "/bao-nhanh/moi?loai=sau");
  await vis(pf, "#crop").selectOption("lua");
  await vis(pf, "#pest_key").selectOption("dao-on");
  await body(pf, "test-bao Đạo ôn lên lá lúa 30 ngày");
  await send(pf);
  await pf.waitForURL(/\?moi=1/);
  const S = alertId(pf.url());
  ok("Tin sâu bệnh ghi tên bệnh và cây", await vis(pf, "h1").innerText().then((t) => t.startsWith("Đạo ôn") && t.endsWith("trên lúa")));
  await pe.goto(`${BASE}/ruong-cua-toi/${P}?mo=sau`);
  const near = await vis(pe, "[data-testid=pest-nearby]").innerText();
  ok("Thửa lúa gần đó hiện Đạo ôn từ Báo nhanh", near.includes("Đạo ôn"), near);
  ok("Link tới tin báo nhanh", (await vis(pe, `[data-testid=pest-nearby] a[href='/bao-nhanh/${S}']`).count()) === 1);

  // 7. Giá rớt → bảng giá tham khảo
  await pf.goto(BASE + "/bao-nhanh/moi?loai=gia");
  await vis(pf, "#crop").selectOption("lua");
  await vis(pf, "#price").fill("5,2");
  await body(pf, "test-bao Thương lái ép giá lúa");
  await send(pf);
  await pf.waitForURL(/\?moi=1/);
  const G = alertId(pf.url());
  ok("Giá rớt vào bảng giá tham khảo", sql(`select count(*) from price_reports where author_id='${F}' and crop='lua' and price_per_kg=5200 and created_at > now() - interval '5 minutes'`) === "1",
    sql(`select crop || ' ' || price_per_kg from price_reports where author_id='${F}' order by created_at desc limit 1`));

  // 8. Gỡ tin của mình, quản trị ẩn tin
  await vis(pf, "button", { hasText: "Gỡ tin này" }).click();
  await pf.waitForURL(/\/bao-nhanh$/);
  ok("Gỡ tin của mình", sql(`select count(*) from alerts where id='${G}'`) === "0");
  const T = sql(`insert into alerts (author_id, kind, body, lat, lng, commune) values ('${E}','trom','test-bao mất gà',10.315,105.915,'Long Hưng') returning id`);
  await pf.goto(`${BASE}/bao-nhanh/${T}`);
  await vis(pf, "button", { hasText: "Quản trị: ẩn tin sai" }).click();
  await vis(pf, "button", { hasText: "Quản trị: hiện lại tin" }).waitFor();
  ok("Quản trị ẩn tin", sql(`select status from alerts where id='${T}'`) === "hidden");
  await pw.goto(BASE + "/bao-nhanh");
  ok("Tin bị ẩn không còn trong danh sách", !(await vis(pw, "main").innerText()).includes("test-bao mất gà"));

  // 9. Giới hạn 5 tin / ngày
  sql(`insert into alerts (author_id, kind, body, lat, lng, commune) select '${W}','thoi_tiet','test-bao giông ' || g,10.31,105.91,'Long Hưng' from generate_series(1,5) g`);
  await pw.goto(BASE + "/bao-nhanh/moi?loai=thoi_tiet");
  await body(pw, "test-bao giông lần 6");
  await send(pw);
  ok("Quá 5 tin / ngày thì chặn", await vis(pw, "p", { hasText: "Hôm nay bạn đã báo 5 tin" }).waitFor().then(() => true, () => false));
} catch (e) {
  ok("Lỗi không mong muốn", false, e.message.split("\n")[0]);
} finally {
  clean();
  sql(`update profiles set lat=${saved.split(",")[0]}, lng=${saved.split(",")[1]} where id='${B}'`);
  sql(`update profiles set lat=${savedE.split(",")[0]}, lng=${savedE.split(",")[1]} where id='${E}'`);
  await b.close();
}
ok("Không lỗi JS", errs.length === 0, errs.join(" | "));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
