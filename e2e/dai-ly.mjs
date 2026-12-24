// Đại lý vật tư (migration 0034): đăng món, sửa giá, cập nhật bằng Excel / CSV / Google Sheet (máy chủ giả ở 3199, cần
// GOOGLE_SHEETS_BASE_URL=http://127.0.0.1:3199), giấy bán thuốc chờ duyệt, bà con chọn đại lý rồi xem giá, gọi, khen, ghi bán, sổ thu chi, quyền (RLS). Kho và giao hàng: dai-ly-kho.mjs.
// Dùng 0901000006 = đại lý, 0912345678 = chủ ruộng, 0900000001 = quản trị. File mẫu: du-lieu/bang-hang.xlsx.
import { chromium, devices } from "playwright";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import http from "node:http";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const psql = (q) => { try { return execFileSync("psql", ["-qAt", DB, "-c", q], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim(); } catch (e) { return e.stderr.toString(); } };
const sql = (q) => { const r = psql(q); if (r.startsWith("ERROR")) throw new Error(`${q}\n${r}`); return r; };
const asUser = (uid, q) => psql(`set role authenticated; set request.jwt.claims='{"sub":"${uid}","role":"authenticated"}'; ${q}`);
const FILE = new URL("./du-lieu/bang-hang.xlsx", import.meta.url).pathname;
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${v ? "" : x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);

const OPEN = "MoPublicSheetId_000000001", PRIVATE = "RiengTuSheetId_0000000002";
const google = http.createServer((q, s) => {
  if (q.url === `/spreadsheets/d/${OPEN}/export?format=xlsx`) s.writeHead(200, { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }).end(readFileSync(FILE));
  else s.writeHead(200, { "content-type": "text/html" }).end("<html>Đăng nhập</html>");
}).listen(3199);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
let cur;
process.on("uncaughtException", async (e) => {
  console.log(R.join("\n"));
  console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url());
  await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true });
  process.exit(1);
});
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"], acceptDownloads: true });
  c.setDefaultTimeout(10000);
  await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (r) => r.abort());
  // Không mở tel: / Zalo thật, để các lần bấm sau vẫn chạy
  await c.addInitScript(() => addEventListener("click", (e) => { if (/^tel:|zalo/.test(e.target.closest?.("a")?.href ?? "")) e.preventDefault(); }));
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  cur = p;
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill(phone);
  await p.locator("input[name=agree]:visible").check();
  await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/chon-vai-tro|ho-so|trang-chu|cho/);
  return p;
}
const shot = (p, n) => p.screenshot({ path: `${SHOT}dl-${n}.png`, fullPage: true, style: "nav[aria-label='Menu chính']{position:static!important}" });
const idOf = (phone) => sql(`select id from profiles where phone='${phone}'`);

const d = await session("0901000006");
const f = await session("0912345678");
const a = await session("0900000001");
const did = idOf("84901000006"), fid = idOf("84912345678"), aid = idOf("84900000001");
sql(`delete from supply_products where owner_id='${did}'; delete from shops where owner_id='${did}'; delete from shop_papers where owner_id='${did}'; delete from shop_reviews where shop_id='${did}'; delete from contacts where to_id='${did}'; delete from notifications where user_id='${did}'; delete from money_entries where owner_id='${did}'; delete from shop_sales where owner_id='${did}'; delete from stock_batches where owner_id='${did}'`);
sql(`update profiles set role=null, full_name=null, lat=null, lng=null, commune=null where id='${did}'`);
// Chạy xong trả tên, vai trò, chỗ ở của hai tài khoản dùng chung về như cũ, để bài test khác không bị ảnh hưởng
const saved = sql(`select string_agg(format('update profiles set role=%L, full_name=%L, lat=%L, lng=%L, district=%L, commune=%L, is_admin=%L where id=%L;', role, full_name, lat, lng, district, commune, is_admin, id), ' ') from profiles where id in ('${fid}', '${aid}')`);
sql(`update profiles set role='farmer', full_name='Chú Tư', lat=10.031, lng=105.781, district='Phong Điền', commune='Tân Phú', is_admin=false, is_banned=false where id='${fid}'`);
sql(`update profiles set role='farmer', full_name='Quản trị', lat=10.031, lng=105.781, commune='Tân Phú', is_admin=true, is_banned=false where id='${aid}'`);
sql(`delete from plots where owner_id='${fid}' and name like 'DL %'`);
sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date, status) select '${fid}', 'DL Lúa ' || n, 'lua', 5, 'cong', (now() at time zone 'Asia/Ho_Chi_Minh')::date - 17, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 78, 'growing' from generate_series(1, 3) n`);

// 1. Chọn vai trò Đại lý, điền hồ sơ
cur = d;
await d.goto(BASE + "/chon-vai-tro");
await d.getByRole("button", { name: /Đại lý/ }).click();
await d.waitForURL(/ho-so/);
await d.locator("#full_name:visible").fill("Đại lý Bảy Phước");
await d.locator("#commune:visible").fill("Tân Hòa");
await d.locator("form button.btn-primary:visible").last().click();
await d.waitForURL((u) => !/ho-so/.test(u.pathname));
sql(`update profiles set lat=10.041, lng=105.79, district='Phong Điền' where id='${did}'`);
await d.goto(BASE + "/cua-hang");
ok("1 cửa hàng trống", await seen(d.getByText("Chưa có món nào")));
ok("1 menu dưới của đại lý", (await d.locator("nav[aria-label='Menu chính']").innerText()).includes("Khách hỏi"));

// 2. Thêm một món bằng tay
await d.getByRole("link", { name: /Thêm món/ }).click();
await d.locator("label", { hasText: "Phân bón" }).first().click();
await d.locator("#name").fill("Phân DAP 18-46");
await d.locator("#pack").fill("Bao 50 ký");
await d.locator("input[name=price], input[inputmode=decimal]").first().fill("1150");
await d.locator("#uses").fill("Bón lót, giúp ra rễ mạnh");
await d.locator("fieldset", { hasText: "Dùng cho cây nào" }).locator("label", { hasText: "Lúa" }).first().click();
await shot(d, "01-them-mon");
await d.getByRole("button", { name: "Đăng món này" }).click();
await d.waitForURL(/xong=them/);
ok("2 đăng tay đúng giá, cây", sql(`select price, crops, kind from supply_products where owner_id='${did}'`) === "1150000|{lua}|phan", sql(`select price, crops, kind from supply_products where owner_id='${did}'`));

// 3. Bảng Excel: coi trước, lỗi từng dòng, hình trong ô và hình nổi
await d.goto(BASE + "/cua-hang/bang-hang");
const [tpl] = await Promise.all([d.waitForEvent("download"), d.getByRole("button", { name: /Tải bảng/ }).click()]);
await tpl.saveAs("/tmp/bang-tai-ve.xlsx");
await shot(d, "02-gui-bang");
await d.getByTestId("sheet-file").setInputFiles(FILE);
await d.getByTestId("import-preview").waitFor();
const n = async (k) => (await d.getByTestId(`count-${k}`).count()) ? Number(await d.getByTestId(`count-${k}`).locator("b").innerText()) : 0;
ok("3 đếm món mới, lỗi", (await n("moi")) === 7 && (await n("loi")) === 3, await d.getByTestId("import-preview").innerText());
const bad = await d.getByTestId("row-loi").allInnerTexts();
ok("3 chất cấm bị chặn", bad.some((x) => /paraquat/i.test(x) && /cấm/i.test(x) && x.includes("dòng 9")), bad.join(" / "));
ok("3 báo giá không đọc được, loại lạ", bad.some((x) => x.includes("ba trăm")) && bad.some((x) => x.includes("đồ linh tinh")), bad.join(" / "));
ok("3 đếm hình, nhắc thuốc chờ giấy", await d.getByTestId("import-preview").innerText().then((t) => t.includes("5 hình") && t.includes("bà con chỉ thấy sau khi")));
await shot(d, "03-coi-lai");
await d.getByRole("button", { name: /^Lưu \d+ món/ }).click();
await d.getByTestId("import-done").waitFor({ timeout: 30000 });
ok("3 lưu đủ 7 món", (await d.getByTestId("import-done").innerText()).includes("Đã lưu 7 món") , await d.getByTestId("import-done").innerText());
ok("3 đủ 5 hình", sql(`select count(photo) from supply_products where owner_id='${did}'`) === "5", sql(`select name, photo from supply_products where owner_id='${did}'`));
ok("3 đọc đúng ô", sql(`select kind, pack, price, crops, in_stock from supply_products where owner_id='${did}' and code='P02'`) === "phan|Bao 50 ký|610000|{*}|t", sql(`select kind, pack, price, crops, in_stock from supply_products where owner_id='${did}' and code='P02'`));
ok("3 giống cây trồng có nhóm riêng", sql(`select kind from supply_products where owner_id='${did}' and code='G01'`) === "giong");
ok("3 hết hàng", sql(`select in_stock from supply_products where owner_id='${did}' and code='N03'`) === "f");

// 4. Gửi lại y file cũ: không đổi gì, không tải hình lần nữa
const photos = sql(`select string_agg(photo, ',' order by code) from supply_products where owner_id='${did}'`);
await d.getByRole("button", { name: "Gửi bảng khác" }).click();
await d.getByText("Hoặc lấy từ Google Sheet").click();
await d.locator("#sheet-link").fill(`https://docs.google.com/spreadsheets/d/${PRIVATE}/edit#gid=0`);
await d.getByRole("button", { name: "Lấy bảng mới nhất" }).click();
ok("4 Google Sheet riêng tư: chỉ cách mở", await seen(d.getByText(/đang để riêng tư/)));
await d.locator("#sheet-link").fill(`https://docs.google.com/spreadsheets/d/${OPEN}/edit?usp=sharing`);
await d.getByRole("button", { name: "Lấy bảng mới nhất" }).click();
await d.getByTestId("import-preview").waitFor();
ok("4 lấy từ Google Sheet, thấy 7 món giữ như cũ", (await n("cu")) === 7 && (await n("moi")) === 0, await d.getByTestId("import-preview").innerText());
await d.getByRole("button", { name: /^Lưu \d+ món/ }).click();
await d.getByTestId("import-done").waitFor({ timeout: 30000 });
ok("4 không tải lại hình", sql(`select string_agg(photo, ',' order by code) from supply_products where owner_id='${did}'`) === photos);
ok("4 nhớ link", sql(`select sheet_id from shop_papers where owner_id='${did}'`) === OPEN);

// 5. CSV: đổi giá, món không có trong bảng thành hết hàng, ô trống giữ như cũ
await d.goto(BASE + "/cua-hang/bang-hang");
ok("5 link đã nhớ sẵn", (await d.locator("#sheet-link").inputValue()).includes(OPEN));
await d.getByTestId("sheet-file").setInputFiles({ name: "gia-moi.csv", mimeType: "text/csv", buffer: Buffer.from("Mã hàng;Tên hàng;Loại hàng;Giá bán\nP01;Phân NPK 16-16-8;;870.000\nP02;;;610000\nT01;;;24500\nN01;;;\nB01;;;45000\n") });
await d.getByTestId("import-preview").waitFor();
const doi = (await d.getByTestId("row-doi").allInnerTexts()).join(" / ");
ok("5 thấy giá cũ, giá mới", doi.includes("Giá 850.000đ thành 870.000đ") && (await n("cu")) === 3, doi);
await d.getByRole("checkbox").check();
await shot(d, "04-doi-gia");
await d.getByRole("button", { name: /^Lưu \d+ món/ }).click();
await d.getByTestId("import-done").waitFor({ timeout: 30000 });
ok("5 giá mới, giữ công dụng, B01 đúng giá", sql(`select string_agg(price || coalesce(uses,''), ',' order by code) from supply_products where owner_id='${did}' and code in ('P01','B01')`) === "45000Che tay khi pha thuốc,870000Bón thúc, giúp lúa đẻ nhánh", sql(`select string_agg(price || coalesce(uses,''), ',' order by code) from supply_products where owner_id='${did}' and code in ('P01','B01')`));
ok("5 DAP thành hết hàng", sql(`select in_stock from supply_products where owner_id='${did}' and name like '%DAP%'`) === "f");
// Bảng app xuất ra đọc lại được, không đổi gì
const [mine] = await Promise.all([d.waitForEvent("download"), d.goto(BASE + "/cua-hang/bang-hang").then(() => d.getByRole("button", { name: /Tải bảng/ }).click())]);
await mine.saveAs("/tmp/bang-cua-toi.xlsx");
await d.getByTestId("sheet-file").setInputFiles("/tmp/bang-cua-toi.xlsx");
await d.getByTestId("import-preview").waitFor();
ok("5 tải về gửi lại: giữ như cũ hết", (await n("cu")) === 8 && (await n("doi")) === 0, await d.getByTestId("import-preview").innerText());
await d.getByRole("button", { name: "Chọn bảng khác" }).click();
await d.getByTestId("sheet-file").setInputFiles({ name: "x.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("PK hỏng") });
ok("5 file hỏng: báo rõ", await seen(d.locator("p[role=alert]")));

// 6. Sửa giá tại chỗ, còn / hết
await d.goto(BASE + "/cua-hang");
await d.getByLabel("Giá Phân urê").fill("605");
await d.getByRole("button", { name: "Lưu giá" }).click();
await d.getByRole("button", { name: "Lưu giá" }).waitFor({ state: "detached" });
ok("6 sửa giá nhanh", sql(`select price from supply_products where owner_id='${did}' and code='P02'`) === "605000");
sql(`update supply_products set price_at=now()-interval '12 days' where owner_id='${did}' and code='N01'`);
await d.reload();
await shot(d, "05-cua-hang");
const warn = d.getByTestId("license-warning");
ok("6 nhắc thuốc chưa hiện", (await warn.innerText()).includes("1 món thuốc"));

// 7. Chưa duyệt giấy: bà con không thấy thuốc, kể cả gọi thẳng dữ liệu
ok("7 RLS giấu thuốc", asUser(fid, `select count(*) from supply_products where owner_id='${did}' and kind='thuoc'`) === "0");
ok("7 RLS thấy phân", Number(asUser(fid, `select count(*) from supply_products where owner_id='${did}' and kind='phan'`)) === 3);
ok("7 RLS không sửa được hàng người khác", asUser(fid, `update supply_products set price=1000 where owner_id='${did}' returning id`) === "");
ok("7 RLS nông dân không đăng được", /ERROR/.test(asUser(fid, `insert into supply_products (owner_id, kind, name) values ('${fid}', 'phan', 'Thử')`)));
ok("7 đại lý không tự duyệt được", /ERROR/.test(asUser(did, `update shops set licensed_until='2099-01-01' where owner_id='${did}'`)) && asUser(did, `select admin_check_license('${did}', true, '2099-01-01')`) === "not_admin");
ok("7 người khác không coi được giấy", asUser(fid, `select count(*) from shop_papers`) === "0");
await d.goto(BASE + "/cua-hang/thong-tin");
await d.locator("#address").fill("Chợ Tân Hòa, gần cầu");
await d.locator("#hours").fill("6 giờ sáng tới 6 giờ chiều");
await d.getByText("Có giao tận ruộng").click();
await d.getByText("Cho mua thiếu, trả sau").click();
await d.getByRole("button", { name: "Lưu", exact: true }).click();
await d.waitForURL(/cua-hang$/);
await d.goto(BASE + "/cua-hang/thong-tin");
await d.locator("#giay input[type=file]").first().setInputFiles({ name: "giay.png", mimeType: "image/png", buffer: await a.screenshot() });
await d.locator("#license_no").fill("12/GCN-TEST");
await d.locator("#license_until").fill(`${new Date().getFullYear() + 2}-06-30`);
await shot(d, "06-giay-phep");
await d.getByRole("button", { name: "Gửi giấy" }).click();
ok("7 gửi giấy, chờ duyệt", await seen(d.getByText(/Đang chờ quản trị viên coi|Đã gửi\./)));
cur = a;
await a.goto(BASE + "/quan-tri");
const lic = a.getByTestId("license-row").filter({ hasText: "Bảy Phước" });
await lic.waitFor();
ok("7 quản trị mở được ảnh giấy", await lic.locator("img").evaluate((i) => i.decode().then(() => i.naturalWidth > 0)).catch(() => false));
ok("7 ảnh giấy không mở công khai", (await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321"}/storage/v1/object/public/licenses/${sql(`select license_photo from shop_papers where owner_id='${did}'`)}`)).status >= 400);
await lic.screenshot({ path: `${SHOT}dl-07-duyet-giay.png` });
await lic.getByRole("button", { name: "Duyệt", exact: true }).click();
await lic.waitFor({ state: "detached" });
ok("7 duyệt xong bà con thấy thuốc", asUser(fid, `select count(*) from supply_products where owner_id='${did}' and kind='thuoc'`) === "1");
ok("7 đại lý được báo", sql(`select count(*) from notifications where user_id='${did}' and title like '%được duyệt%'`) === "1");

// 8. Nông dân: chọn đại lý trước, giá chỉ thấy trong trang từng đại lý
const other = sql("select id from profiles where phone='84901000005'") || (await session("0901000005"), idOf("84901000005"));
sql(`update profiles set role='dealer', full_name='Vật tư Hai Lúa', lat=10.09, lng=105.82, commune='Trường Long', is_banned=false where id='${other}'; delete from supply_products where owner_id='${other}'`);
sql(`insert into supply_products (owner_id, kind, name, pack, price, uses, crops, price_at) values ('${other}', 'phan', 'Phân Urê', 'bao 50 ký', 640000, 'Bón đạm', '{lua}', now())`);
cur = f;
const cards = () => f.getByTestId("shop-card").allInnerTexts();
await f.goto(BASE + "/cho");
await f.getByRole("link", { name: "Vật tư" }).first().click();
await f.waitForURL(/cho\/vat-tu/);
ok("8 nhắc đợt bón của thửa", await seen(f.getByTestId("fert-soon")));
ok("8 danh sách đại lý, gần trước", (await cards())[0].includes("Bảy Phước") && (await cards())[1].includes("Hai Lúa"), (await cards()).join(" / "));
ok("8 danh sách không có giá", !/\d{3}đ/.test(await f.locator("main").innerText()), await f.locator("main").innerText());
await shot(f, "08-cho-vat-tu");
await f.getByRole("link", { name: "Giống cây trồng" }).click();
await f.waitForURL(/loai=giong/);
await f.getByTestId("shop-card").filter({ hasText: "Hai Lúa" }).waitFor({ state: "detached" });
ok("8 lọc đại lý bán giống", (await cards()).length === 1 && (await cards())[0].includes("Bảy Phước"));
await f.goto(BASE + "/cho/vat-tu?q=ure");
ok("8 tìm món: ra đại lý có bán, không kèm giá", (await cards()).length === 2 && (await cards()).every((x) => /Có Phân urê/i.test(x)) && !/\d{3}đ/.test((await cards()).join()), (await cards()).join(" / "));
await shot(f, "09-tim-mon");
await f.getByTestId("shop-card").first().click();
await f.waitForURL(/dai-ly\/.*q=ure/);
await f.getByTestId("shop-product").first().waitFor();
ok("8 vào đại lý thấy đúng món, có giá", (await f.getByTestId("shop-product").allInnerTexts()).join() .includes("605.000đ") && (await f.getByTestId("shop-product").count()) === 1);
await f.getByTestId("shop-product").first().click();
await f.waitForURL(/vat-tu\/[0-9a-f-]{36}/);
await f.getByTestId("seller").waitFor();
const item = await f.locator("main").innerText();
ok("8 món có giá, công dụng, cây", ["605.000đ", "Bón đạm", "Dùng cho cây", "Bảy Phước"].every((x) => item.includes(x)), item);
ok("8 trang món không có giá đại lý khác", !item.includes("Hai Lúa") && !item.includes("640.000") && !item.includes("Rẻ nhất"));
await f.locator("main img, img").first().evaluate((i) => i.decode());
await shot(f, "10-mot-mon");
await f.getByTestId("seller").getByRole("link", { name: /Gọi/ }).click();
await f.waitForTimeout(1500);
ok("8 gọi: ghi đúng món", sql(`select count(*) from contacts c join supply_products s on s.id=c.product_id where c.from_id='${fid}' and c.to_id='${did}' and s.code='P02'`) === "1");
await f.goto(`${BASE}/cho/vat-tu/${sql(`select id from supply_products where owner_id='${did}' and code='N01'`)}`);
ok("8 giá đã lâu: nên gọi hỏi lại", await seen(f.getByText("nên gọi hỏi lại")));

// 9. Trang đại lý, khen
await f.goto(`${BASE}/cho/dai-ly/${did}`);
await f.getByTestId("shop-review").waitFor();
const page = await f.locator("body").innerText();
ok("9 trang đại lý đủ thông tin", ["Bảy Phước", "Chợ Tân Hòa", "6 giờ sáng", "Có giấy được bán thuốc", "Giao tận ruộng", "Cho mua thiếu", "Chess"].every((x) => page.includes(x)), page.slice(0, 600));
await f.getByText("Đại lý có đưa hóa đơn").click();
await f.getByRole("button", { name: /Mua, ưng/ }).click();
ok("9 ghi đã mua", await seen(f.getByText("1 trên 1 người khen")));
await shot(f, "11-trang-dai-ly");
ok("9 chưa gọi thì không khen được", asUser(aid, `select review_shop('${did}', true, true)`) === "not_called", asUser(aid, `select review_shop('${did}', true, true)`));
await f.goto(BASE + "/cuoc-goi");
ok("9 nhật ký gọi có tên món", (await f.getByTestId("call-row").allInnerTexts()).some((x) => x.includes("Bảy Phước") && x.includes("Phân urê")));

// 10. Đại lý coi khách hỏi
cur = d;
await d.goto(BASE + "/khach-hoi");
await d.getByTestId("lead").first().waitFor();
const lead = await d.getByTestId("lead").first().innerText();
ok("10 thấy người hỏi, món hỏi", lead.includes("Chú Tư") && lead.includes("Phân urê"), lead);
ok("10 số thửa sắp cần phân, không tên", /3[\s\S]*thửa lúa/.test(await d.getByTestId("demand").innerText()), await d.getByTestId("demand").innerText());
await shot(d, "12-khach-hoi");
ok("10 người không phải đại lý không coi được số thửa", asUser(fid, "select supply_demand()") === "[]");

// 10b. Sổ thu chi của đại lý
await d.goto(BASE + "/thu-chi");
await d.waitForURL(/cua-hang\/thu-chi/);
await d.getByRole("link", { name: "Ghi bán hàng" }).click();
await d.getByLabel("Tìm món đã bán").fill("ure");
await d.getByRole("button", { name: /Phân urê/ }).click();
await d.getByLabel("Số lượng Phân urê").fill("2");
ok("10 tính tiền theo số lượng", (await d.getByTestId("sale-total").innerText()) === "1.210.000đ", await d.getByTestId("sale-total").innerText());
await d.getByRole("button", { name: "Chú Tư", exact: true }).click();
ok("10 người vừa gọi có sẵn để chọn, kèm số", (await d.locator("input[name=buyer_phone]").inputValue()) === "0912345678");
await d.getByRole("button", { name: "Ghi vào sổ" }).click();
await d.waitForURL(/ban\/[0-9a-f-]{36}/);
ok("10 sổ có món, tiền", sql(`select dir, kind, amount, note from money_entries where owner_id='${did}'`) === "thu|ban_hang|1210000|Chú Tư, Phân urê", sql(`select dir, kind, amount, note from money_entries where owner_id='${did}'`));
await d.goto(BASE + "/cua-hang/thu-chi");
await d.getByText("Ghi khoản thu chi khác").click();
await d.getByTestId("ledger-form").getByRole("button", { name: "Nhập hàng" }).click();
await d.getByTestId("ledger-form").locator("input[inputmode=decimal]").fill("900");
await d.getByRole("button", { name: "Lưu khoản chi" }).click();
await d.getByText("Đã ghi vào sổ").first().waitFor();
await d.goto(BASE + "/cua-hang/thu-chi");
const sum = await d.getByTestId("ledger-sum").innerText();
ok("10 thu, chi, còn lời 310 ngàn", /Còn lời/.test(sum) && sum.includes("310"), sum);
ok("10 món bán trong tháng", (await d.getByTestId("sold-items").innerText()).includes("Bán 2 bao"), await d.getByTestId("sold-items").innerText());
ok("10 người khác không xem được sổ", asUser(fid, `select count(*) from money_entries where owner_id='${did}'`) === "0");
await d.getByTestId("ledger-entries").getByRole("button", { name: /Xoá/ }).first().click();
await d.getByTestId("ledger-entries").locator("li").nth(1).waitFor({ state: "detached" });
ok("10 xoá một khoản", sql(`select count(*) from money_entries where owner_id='${did}'`) === "1");

// 11. Quản trị ẩn món, giấy hết hạn thì thuốc tự ẩn
const p02 = sql(`select id from supply_products where owner_id='${did}' and code='P02'`);
cur = a;
await a.goto(`${BASE}/cho/vat-tu/${p02}`);
await a.getByRole("button", { name: /ẩn món này/ }).click();
await a.getByRole("button", { name: /hiện lại/ }).waitFor();
ok("11 ẩn rồi bà con không thấy", asUser(fid, `select count(*) from supply_products where id='${p02}'`) === "0");
ok("11 đại lý không tự hiện lại", /ERROR/.test(asUser(did, `update supply_products set hidden=false where id='${p02}'`)));
sql(`update shops set licensed_until=(now() at time zone 'Asia/Ho_Chi_Minh')::date - 1 where owner_id='${did}'`);
ok("11 giấy hết hạn: thuốc ẩn", asUser(fid, `select count(*) from supply_products where owner_id='${did}' and kind='thuoc'`) === "0");
await d.goto(BASE + "/thu-chi");
ok("11 trang khác của đại lý không lỗi", !/500|lỗi/i.test(await d.locator("h1").first().innerText()));
for (const u of ["/trang-chu", "/ho-so", "/dang", "/cho", "/cuoc-goi", "/chinh-sach", "/dieu-khoan", "/cho/vat-tu", `/cho/dai-ly/${other}`]) {
  const res = await d.goto(BASE + u);
  ok(`11 đại lý mở ${u}`, res.status() < 400 && !(await d.getByText("Có lỗi").count()));
}
ok("không lỗi trang", errs.length === 0, errs.join(" | "));
sql(saved);
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
google.close();
await b.close();
process.exit(R.some((r) => r.startsWith("FAIL")) ? 1 : 0);
