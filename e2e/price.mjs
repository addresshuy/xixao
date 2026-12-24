// Giá nông sản tham khảo: báo giá, bảng giá gần tôi / cả nước, xu hướng, chi tiết, gợi ý giá ở thửa và đăng bán, quản trị ẩn tin sai.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];

const F = sql("select id from profiles where phone='84912345678'"); // nông dân + quản trị (10.3, 105.9)
const E = sql("select id from profiles where phone='84900000001'"); // nông dân cách ~7 km
const B = sql("select id from profiles where phone='84900000002'"); // thương lái cách ~32 km
const clean = () => {
  sql("delete from price_reports");
  sql("delete from plots where name like 'test-gia%'");
};
clean();
sql(`update profiles set role='farmer', is_banned=false where id='${E}'`);
sql(`update profiles set is_admin=true, commune='Tân Phú', district='Châu Thành', lat=10.3, lng=105.9 where id='${F}'`);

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
  await p.waitForURL(/chon-vai-tro|ho-so|trang-chu|cho/);
  return p;
}
const vis = (p, s) => p.locator(`${s}:visible`);
const text = async (p, s) => (await vis(p, s).first().innerText()).replace(/\s+/g, " ");

let p;
try {
  p = await session("0912345678");
  // 1. Lối vào + bảng trống
  await p.goto(BASE + "/trang-chu");
  ok("Trang chủ có chip Giá nông sản", await vis(p, "a[href='/gia']").first().waitFor().then(() => true, () => false));
  await p.goto(BASE + "/gia");
  ok("Bảng giá trống có lời nhắn", (await p.locator(":text('Chưa có ai báo giá'):visible").count()) > 0);

  // 2. Báo giá qua form
  await vis(p, "a[href='/gia/bao']").first().click();
  await p.waitForURL(/\/gia\/bao/);
  await vis(p, "[data-testid=crop-lua]").click();
  await vis(p, "#price").fill("abc");
  await p.getByRole("button", { name: "Báo giá" }).click();
  await vis(p, "form [role=alert]").waitFor();
  const alertText = await vis(p, "form [role=alert]").innerText();
  const kept = await p.locator("[data-testid=crop-lua][aria-pressed=true]:visible").count();
  ok("Giá sai báo lỗi, giữ loại đã chọn", alertText.includes("Giá chưa đúng") && kept >= 1, `${alertText} | checked=${kept}`);
  await vis(p, "#price").fill("7,2");
  await vis(p, "#variety").fill("OM 18");
  await p.getByRole("button", { name: "Báo giá" }).click();
  await p.waitForURL(/\/gia\/lua\?da-bao=1/);
  ok("Báo xong mở trang giá lúa", (await text(p, "[data-testid=price-summary]")).includes("7.200đ"), await text(p, "[data-testid=price-summary]"));
  ok("Lưu đúng giá, giống, xã từ hồ sơ", sql(`select price_per_kg||'|'||variety||'|'||commune from price_reports where author_id='${F}'`) === "7200|OM 18|Tân Phú");
  // Báo lại cùng ngày thì sửa
  await p.goto(BASE + "/gia/bao?cay=lua");
  ok("Điền sẵn giống lần trước", (await vis(p, "#variety").inputValue()) === "OM 18");
  await vis(p, "#price").fill("7,3");
  await p.getByRole("button", { name: "Báo giá" }).click();
  await p.waitForURL(/da-bao=1/);
  ok("Báo lại cùng ngày thì sửa giá cũ", sql(`select count(*)||'|'||max(price_per_kg) from price_reports where author_id='${F}'`) === "1|7300");

  // 3. Thêm giá của người khác: gần 7.700, tuần trước 6.500, ở xa 20.000
  sql(`insert into price_reports (author_id, crop, price_per_kg, district, commune, lat, lng) values ('${E}','lua',7700,'Châu Thành','Phú Hưng',10.35,105.95)`);
  sql(`insert into price_reports (author_id, crop, price_per_kg, district, commune, lat, lng, report_date, created_at, updated_at) values ('${E}','lua',6500,'Châu Thành','Phú Hưng',10.35,105.95,current_date-10,now()-interval '10 days',now()-interval '10 days')`);
  sql(`insert into price_reports (author_id, crop, price_per_kg, district, commune, lat, lng) values ('${B}','lua',20000,'Phong Điền','Nhơn Ái',10.035,105.785)`);
  await p.goto(BASE + "/gia");
  let board = await text(p, "[data-testid=price-board]");
  ok("Gần tôi: trung vị 7.500đ, không tính giá ở xa", board.includes("7.500đ") && board.includes("2 bà con báo") && !board.includes("20.000"), board);
  ok("Khoảng giá", board.includes("Từ 7.300đ đến 7.700đ"), board);
  ok("Xu hướng so tuần trước", board.includes("▲ Tăng 15%"), board);
  await p.goto(BASE + "/gia?xa=tat-ca");
  board = await text(p, "[data-testid=price-board]");
  ok("Cả nước: tính cả giá ở xa", board.includes("3 bà con báo") && /đến 1\d\.\d{3}đ/.test(board), board);

  // 4. Chi tiết
  await p.goto(BASE + "/gia/lua");
  const recent = await text(p, "[data-testid=price-recent]");
  ok("Mới báo: giá, giống, xã, không tên", recent.includes("7.300đ") && recent.includes("OM 18") && recent.includes("Phú Hưng") && !recent.includes("0912") && !recent.includes("8491"), recent);
  ok("Giá từng ngày", (await p.locator("[data-testid=price-days]:visible").count()) > 0);
  ok("Thấy giá mình báo hôm nay + nút sửa", (await p.locator(":text('Hôm nay bạn báo 7.300đ'):visible").count()) > 0);

  // 5. Quản trị ẩn tin sai
  const admin = vis(p, "form:has(input[name=hide])");
  ok("Quản trị thấy danh sách tin báo", (await admin.count()) >= 3);
  const eRow = admin.filter({ hasText: "7.700đ" }).first();
  await eRow.getByRole("button", { name: "Ẩn" }).click();
  await p.waitForFunction(() => document.body.innerText.includes("Hiện"));
  ok("Ẩn tin báo", sql(`select status from price_reports where author_id='${E}' and price_per_kg=7700`) === "hidden");
  await p.goto(BASE + "/gia/lua");
  ok("Tin bị ẩn không tính", (await text(p, "[data-testid=price-summary]")).includes("7.300đ"));
  sql(`update price_reports set status='ok' where author_id='${E}'`);

  // 6. Gợi ý giá ở thửa
  const P = sql(`insert into plots (owner_id, name, crop, start_date, harvest_date) values ('${F}','test-gia lúa','lua',current_date-60,current_date+30) returning id`);
  await p.goto(`${BASE}/ruong-cua-toi/${P}?mo=thu`);
  const pulse = vis(p, "[data-testid=market-pulse]").first();
  ok("Thửa: thẻ giá quanh đây", (await pulse.innerText()).includes("7.500đ một ký"), await pulse.innerText());
  ok("Thửa: còn ngày thu hoạch", (await pulse.innerText()).includes("Còn 30 ngày nữa thu hoạch"));
  ok("Thửa: ô thu chi mở sẵn", await vis(p, "[data-testid=plot-money]").first().isVisible());
  const hint = vis(p, "[data-testid=price-ref]").first();
  ok("Thửa: gợi ý giá quanh đây", (await hint.innerText()).includes("7.500đ"), await hint.innerText());
  await hint.getByRole("button", { name: "Dùng giá này" }).click();
  ok("Bấm Dùng giá này điền 7,5", (await vis(p, "input[name=price]").first().inputValue()) === "7,5");

  // 7. Gợi ý giá khi đăng bán
  await p.goto(BASE + "/cho/ban");
  await p.locator("label:has(input[name=crop][value=lua]):visible").click();
  ok("Đăng bán: gợi ý giá theo loại", (await text(p, "[data-testid=price-ref]")).includes("7.500đ một ký"));

  // 8. Xoá giá của mình
  await p.goto(BASE + "/gia/lua");
  await p.locator("form:has(:text('Hôm nay bạn báo')):visible").getByRole("button", { name: "Xoá" }).click();
  await p.waitForFunction(() => !document.body.innerText.includes("Hôm nay bạn báo"));
  ok("Xoá giá mình báo", sql(`select count(*) from price_reports where author_id='${F}'`) === "0");

  // 8b. 6 ô thông dụng có tăng/giảm so với hôm qua, tìm nông sản khác, thêm loại mới không trùng
  sql(`insert into price_reports (author_id, crop, price_per_kg, district, commune, lat, lng) values ('${E}','xoai',30000,'Châu Thành','Phú Hưng',10.35,105.95)`);
  sql(`insert into price_reports (author_id, crop, price_per_kg, district, commune, lat, lng, report_date, created_at, updated_at) values ('${E}','xoai',25000,'Châu Thành','Phú Hưng',10.35,105.95,current_date-1,now()-interval '30 hours',now()-interval '30 hours')`);
  await p.goto(BASE + "/gia/bao");
  const grid = vis(p, "[data-testid=common-crops]");
  ok("6 ô nông sản thông dụng + ô Nông sản khác", (await grid.locator("[data-testid^=crop-]").count()) === 6 && (await grid.getByRole("button", { name: /Nông sản khác/ }).count()) === 1);
  ok("Ô xoài: giá hôm nay, tăng so với hôm qua", (await text(p, "[data-testid=crop-xoai]")).includes("30.000đ") && (await text(p, "[data-testid=crop-xoai]")).includes("▲ 20%"), await text(p, "[data-testid=crop-xoai]"));
  await grid.getByRole("button", { name: /Nông sản khác/ }).click();
  const other = vis(p, "[data-testid=other-crops]");
  await vis(p, "#crop_search").fill("buoi");
  ok("Tìm không dấu ra Bưởi", (await other.getByRole("button", { name: /Bưởi/ }).count()) === 1);
  await vis(p, "#crop_search").fill("dừa xiêm");
  ok("Tên gọi khác ra Dừa, không cho thêm trùng", (await other.getByRole("button", { name: /Dừa/ }).count()) >= 1 && (await other.getByRole("button", { name: /Thêm/ }).count()) === 0);
  await vis(p, "#crop_search").fill("Sa pô");
  await other.getByRole("button", { name: "Thêm “Sa pô”" }).click();
  ok("Loại mới hiện thành ô đã chọn", (await grid.getByRole("button", { name: /Sa pô/ }).getAttribute("aria-pressed")) === "true");
  await vis(p, "#price").fill("12");
  await p.getByRole("button", { name: "Báo giá" }).click();
  await p.waitForURL(/da-bao=1/);
  ok("Lưu loại mới", sql(`select crop||'|'||price_per_kg from price_reports where author_id='${F}' and crop like 'x:%'`) === "x:Sa pô|12000");
  ok("Trang giá loại mới", (await text(p, "[data-testid=price-summary]")).includes("12.000đ"), await text(p, "[data-testid=price-summary]"));
  await p.goto(BASE + "/gia/bao");
  await vis(p, "[data-testid=common-crops]").getByRole("button", { name: /Nông sản khác/ }).click();
  await vis(p, "#crop_search").fill("sapo");
  ok("Gõ lại tên đã có: chọn trong danh sách, không thêm trùng", (await other.getByRole("button", { name: /Sa pô/ }).count()) === 1 && (await other.getByRole("button", { name: /Thêm/ }).count()) === 0);
  await other.getByRole("button", { name: /Sa pô/ }).click();
  await vis(p, "#price").fill("13");
  await p.getByRole("button", { name: "Báo giá" }).click();
  await p.waitForURL(/da-bao=1/);
  ok("Báo lại loại tự thêm thì sửa giá cũ", sql(`select count(*)||'|'||max(price_per_kg) from price_reports where author_id='${F}' and crop like 'x:%'`) === "1|13000");
  await p.goto(BASE + "/gia");
  ok("Bảng giá có loại tự thêm", (await text(p, "[data-testid=price-board]")).includes("Sa pô"));
  await p.context().close();

  // 9. Người làm: xem được, không báo được, không thấy phần quản trị
  p = await session("0987654321");
  await p.goto(BASE + "/gia/lua");
  ok("Người làm xem được giá", (await text(p, "[data-testid=price-summary]")).includes("đ"));
  ok("Người làm không có nút báo giá, không thấy quản trị", (await vis(p, "a[href^='/gia/bao']").count()) === 0 && (await vis(p, "form:has(input[name=hide])").count()) === 0);
  await p.goto(BASE + "/gia/bao");
  await p.waitForURL(/\/gia$/);
  ok("Người làm mở form báo giá bị đưa về bảng giá", true);
  const rpc = sql(`select set_config('request.jwt.claims', json_build_object('sub',(select id from profiles where phone='84987654321'),'role','authenticated')::text, false); set role authenticated; select public.report_price('lua', 7000)`).split("\n").pop();
  ok("Gọi thẳng hàm báo giá cũng bị chặn", rpc === "not_allowed", rpc);
  const peek = sql(`select set_config('request.jwt.claims', json_build_object('sub',(select id from profiles where phone='84987654321'),'role','authenticated')::text, false); set role authenticated; select count(*) from price_reports`).split("\n").pop();
  ok("Không đọc thẳng được tin báo của người khác (RLS)", peek === "0", peek);
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Lỗi", false, e.message.split("\n")[0]);
  await p?.screenshot({ path: "/tmp/price-fail.png", fullPage: true });
}
await b.close();
clean();
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
process.exit(R.some((x) => x.startsWith("FAIL")) ? 1 : 0);
