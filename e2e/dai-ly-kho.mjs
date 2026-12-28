// Kho, sổ bán, giao hàng của đại lý (migration 0034): nhập 10 tấn bằng bảng tính, gửi lại không cộng hai lần, nhóm hàng, bán trừ kho,
// khách trả một phần rồi trả thêm, giao hàng tự chở / người chở quen / đăng ở Xe chở, huỷ đơn, bỏ lần nhập, quyền (RLS).
// Dùng 0901000006 = đại lý, 0912345678 = khách. Hồ sơ đặt thẳng bằng SQL nên chạy riêng được.
import { chromium, devices } from "playwright";
import { execFileSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const psql = (q) => { try { return execFileSync("psql", ["-qAt", DB, "-c", q], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim(); } catch (e) { return e.stderr.toString(); } };
const sql = (q) => { const r = psql(q); if (r.startsWith("ERROR")) throw new Error(`${q}\n${r}`); return r; };
const asUser = (uid, q) => psql(`set role authenticated; set request.jwt.claims='{"sub":"${uid}","role":"authenticated"}'; ${q}`);
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${v ? "" : x}`);
const is = (n, got, want) => ok(n, got === want, `được ${got}, cần ${want}`);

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
const shot = (p, n) => p.screenshot({ path: `${SHOT}dk-${n}.png`, fullPage: true, style: "nav[aria-label='Menu chính']{position:static!important}" });
const idOf = (phone) => sql(`select id from profiles where phone='${phone}'`);

const d = await session("0901000006");
const did = idOf("84901000006"), fid = idOf("84912345678");
sql(`delete from supply_products where owner_id='${did}'; delete from shops where owner_id='${did}'; delete from shop_sales where owner_id='${did}'; delete from stock_batches where owner_id='${did}'; delete from money_entries where owner_id='${did}'; delete from haul_trips where owner_id='${did}'`);
sql(`update profiles set role='dealer', full_name='Đại lý Bảy Phước', commune='Tân Hòa', district='Phong Điền', lat=10.041, lng=105.79, is_banned=false where id='${did}'; insert into shops (owner_id, address) values ('${did}', 'Chợ Tân Hòa')`);
const stock = (code) => sql(`select s.qty::float8 from supply_stock s join supply_products p on p.id=s.product_id where p.owner_id='${did}' and p.code='${code}'`);
const money = () => sql(`select coalesce(string_agg(dir||' '||kind||' '||amount, ', ' order by created_at, dir), '') from money_entries where owner_id='${did}'`);
const send = async (name, csv) => {
  await d.goto(BASE + "/cua-hang/bang-hang");
  await d.getByTestId("sheet-file").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(csv) });
  await d.getByTestId("import-preview").waitFor();
  return d.getByTestId("import-preview").innerText();
};
const save = async () => { await d.getByRole("button", { name: /^Lưu \d+ món/ }).click(); await d.getByTestId("import-done").waitFor({ timeout: 30000 }); return d.getByTestId("import-done").innerText(); };

// 1. Nhập 10 tấn bằng bảng tính. Bảng kiểu phần mềm bán hàng: chỉ có cột Nhóm hàng, không có Loại hàng
const CSV = `Mã hàng;Tên hàng;Nhóm hàng;Quy cách;Giá bán;Nhập thêm;Giá nhập;Tồn kho
L01;Phân lân Long Thành;Phân lân;Bao 50 ký;230000;10 tấn;200000;
U01;Phân urê Phú Mỹ;;Bao 50 ký;610000;40;560000;
K01;Kali Canada;Phân kali;Bao 50 ký;550000;;;25
C01;Chess 50WG;Thuốc trừ sâu;Gói 15 g;28000;200;21000;
N01;Phân gói lạ;Phân bón;Gói;50000;2 tấn;;
`;
const pre = await send("nhap-hang.csv", CSV);
ok("1 đổi 10 tấn ra 200 bao, hiện giá nhập, kho mới", pre.includes("Nhập 200 bao (10 tấn) giá 200.000đ, kho thành 200 bao (10 tấn)"), pre);
ok("1 không có ký thì báo, không đoán", /Chưa ghi mỗi bao mấy ký/.test(pre));
ok("1 tổng tiền nhập", (await d.getByTestId("stock-sum").innerText()).includes("66.600.000đ"), await d.getByTestId("stock-sum").innerText());
await shot(d, "01-coi-lai-nhap");
const done = await save();
ok("1 lưu, cộng kho", done.includes("Đã lưu 4 món. Đã cập nhật kho 4 món"), done);
is("1 kho đúng", ["L01", "U01", "K01", "C01"].map(stock).join(), "200,40,25,200");
is("1 tự xếp nhóm", sql(`select string_agg(code||':'||kind||'/'||grp, ',' order by code) from supply_products where owner_id='${did}'`), "C01:thuoc/sau,K01:phan/kali,L01:phan/lan,U01:phan/dam");
is("1 ghi tiền nhập vào sổ chi", money(), "chi nhap_hang 66600000");

// 2. Gửi lại y bảng đó: không cộng hai lần; đợt mới thật thì đánh dấu
const again = await send("nhap-hang.csv", CSV);
ok("2 nhận ra bảng đã nhập", again.includes("3 món có số nhập giống hệt lần trước") && (await d.getByTestId("stock-sum").count()) === 0, again);
await save();
is("2 kho không đổi", ["L01", "U01", "K01", "C01"].map(stock).join(), "200,40,25,200");
// Bảng tải về từ app rồi gửi lại: không đụng tới kho
const [file] = await Promise.all([d.waitForEvent("download"), d.goto(BASE + "/cua-hang/bang-hang").then(() => d.getByRole("button", { name: /Tải bảng/ }).click())]);
await file.saveAs("/tmp/bang-kho.xlsx");
await d.getByTestId("sheet-file").setInputFiles("/tmp/bang-kho.xlsx");
await d.getByTestId("import-preview").waitFor();
is("2 tải về gửi lại: giữ như cũ hết", await d.getByTestId("count-cu").locator("b").innerText(), "4");
const b0 = sql(`select id from supply_products where owner_id='${did}' and code='U01'`);
is("2 cùng một mã thì máy chủ không cộng hai lần", [1, 2].map(() => asUser(did, `select receive_stock('11111111-1111-4111-8111-111111111111', '[{"id":"${b0}","add":5}]', null, null, false)`)).join() + stock("U01"), "ok,done45");
is("2 bỏ lần nhập ghi nhầm", asUser(did, `select undo_receive('11111111-1111-4111-8111-111111111111')`) + stock("U01"), "ok40");

// Ghi theo bao, theo chai: phân mỗi bao 50 ký, thuốc đếm chai
const units = await send("bao-chai.csv", "Tên hàng;Nhóm;Đơn vị;Mỗi bao, chai (ký, ml);Số lượng nhập\nPhân NPK Đầu Trâu;;Bao;50;30\nThuốc sâu Lạ;Trừ sâu;Chai;100 ml;100\nThuốc rầy Lạ;Trừ rầy;;;200 chai\nPhân kali Nga;;;50kg;20\nPhân lân Lạ;;Bao;;10\n");
ok("2 phân tính bao ra ký, thuốc tính chai", ["Nhập 30 bao (1,5 tấn)", "Nhập 100 chai", "Nhập 200 chai", "Nhập 20 bao (1 tấn)"].every((x) => units.includes(x)), units);
ok("2 bao chưa ghi ký thì nhắc", units.includes("Chưa ghi mỗi bao mấy ký"), units);
await shot(d, "10-bao-chai");
await save();
is("2 lưu đơn vị và cỡ", sql(`select string_agg(coalesce(p.pack,'')||'='||s.qty::float8||' '||coalesce(p.grp,''), ', ' order by p.name) from supply_products p join supply_stock s on s.product_id=p.id where p.owner_id='${did}' and p.code is null`), "Bao 50kg=20 kali, Bao=10 lan, Bao 50 ký=30 npk, Chai=200 sau, Chai 100 ml=100 sau");
await d.goto(BASE + "/cua-hang/kho");
await d.getByTestId("stock-group").first().waitFor();
ok("2 kho đếm thuốc theo chai, gói", (await d.getByTestId("stock-group").filter({ hasText: "Thuốc trừ sâu" }).innerText()).includes("300 chai"), await d.getByTestId("stock-group").allInnerTexts().then((x) => x.join()));
await shot(d, "11-kho-bao-chai");
sql(`delete from supply_products where owner_id='${did}' and code is null; delete from stock_batches where owner_id='${did}' and note like '%bao-chai%'`);

// 3. Bán: ông A mua 10 bao, bớt giá, trả một phần, cửa hàng chở
await d.goto(BASE + "/cua-hang/ban/moi");
await d.getByLabel("Tìm món đã bán").fill("lan");
await d.getByRole("button", { name: /Phân lân/ }).click();
await d.getByLabel("Số lượng Phân lân Long Thành").fill("10");
await d.getByLabel("Giá bán Phân lân Long Thành").fill("225");
await d.getByLabel("Tìm món đã bán").fill("kali");
await d.getByRole("button", { name: /Kali Canada/ }).click();
await d.getByLabel("Số lượng Kali Canada").fill("30");
ok("3 báo kho không đủ", (await d.getByTestId("sale-line").nth(1).innerText()).includes("Trong kho chỉ còn 25 bao"));
await d.getByLabel("Số lượng Kali Canada").fill("25");
await d.getByLabel("Tên khách").fill("Ông A");
await d.getByLabel("Số điện thoại khách").fill("0912 345 678");
await d.getByText("Cửa hàng chở", { exact: true }).click();
await d.locator("input[name=ship_to]").fill("Ấp Phú Hòa, xã Tân Phú");
await d.getByRole("textbox", { name: /Tiền chở/ }).fill("150");
is("3 tổng có tiền chở", await d.getByTestId("sale-total").innerText(), "16.150.000đ");
await d.getByText("Trả một phần").click();
await d.getByRole("textbox", { name: "Khách đưa trước" }).fill("5000");
await shot(d, "02-ghi-ban");
await d.getByRole("button", { name: "Ghi vào sổ" }).click();
await d.waitForURL(/ban\/[0-9a-f-]{36}/);
await d.getByTestId("sale-money").waitFor();
const sale = d.url().match(/ban\/([0-9a-f-]{36})/)[1];
is("3 trừ kho", `${stock("L01")},${stock("K01")}`, "190,0");
is("3 hết kho thì tự báo hết hàng", sql(`select in_stock from supply_products where owner_id='${did}' and code='K01'`), "f");
is("3 tổng, đã trả, còn thiếu", sql(`select total, paid, owed from shop_sales where id='${sale}'`), "16150000|5000000|11150000");
await shot(d, "03-don-ban");
await d.getByRole("button", { name: "Khách trả thêm tiền" }).click();
await d.getByRole("button", { name: "Ghi đã trả" }).click();
await d.getByText("Đã trả đủ").waitFor();
is("3 khách trả thêm: đủ tiền, vào sổ thu", sql(`select owed from shop_sales where id='${sale}'`) + "|" + money(), "0|chi nhap_hang 66600000, thu ban_hang 5000000, thu ban_hang 11150000");
is("3 không thu quá số thiếu", asUser(did, `select pay_sale('${sale}', 1000)`), "too_much");

// 4. Giao hàng: tự chở, rồi một đơn tìm xe trên app, một đơn người chở quen
await d.goto(BASE + "/cua-hang/giao-hang");
const card = d.getByTestId("delivery").filter({ hasText: "Ông A" });
const text = await card.innerText();
ok("4 đơn cần giao có hàng, chỗ giao, số khách, tiền chở", ["10 bao", "Phân lân", "Ấp Phú Hòa", "0912345678", "150.000đ", "khách trả"].every((x) => text.includes(x)), text);
is("4 nút gọi khách", await card.getByRole("link", { name: "Gọi Ông A" }).getAttribute("href"), "tel:+84912345678");
await card.getByRole("button", { name: "Đang chở" }).click();
await card.getByTestId("ship-state").getByText("Đang chở").waitFor();

const sell = async (name, code, qty, after) => {
  await d.goto(`${BASE}/cua-hang/ban/moi?mon=${sql(`select id from supply_products where owner_id='${did}' and code='${code}'`)}`);
  await d.locator("input[aria-label^='Số lượng']").fill(String(qty));
  await d.getByLabel("Tên khách").fill(name);
  await d.getByLabel("Số điện thoại khách").fill("0912345678");
  await d.getByText("Tìm người chở", { exact: true }).click();
  await d.locator("input[name=ship_to]").fill("Ấp Mỹ Lợi, xã Tân Phú");
  await after?.();
  await d.getByRole("button", { name: "Ghi vào sổ" }).click();
  await d.waitForURL(/ban\/[0-9a-f-]{36}/);
  await d.getByTestId("delivery").waitFor();
  return d.url().match(/ban\/([0-9a-f-]{36})/)[1];
};
const s2 = await sell("Bà Sáu", "L01", 20);
await d.getByRole("link", { name: "Đăng tìm xe" }).click();
await d.waitForURL(/xe-cho\/dang\?don=/);
await d.locator("input[name=goods]").waitFor();
const v = await Promise.all(["goods", "quantity", "from_place", "to_place"].map((n) => d.locator(`input[name=${n}]`).inputValue()));
is("4 chuyến xe điền sẵn hàng, số ký, chỗ lấy, chỗ giao", v.join("|"), "20 bao Phân lân Long Thành|1 tấn|Đại lý Bảy Phước, Chợ Tân Hòa|Ấp Mỹ Lợi, xã Tân Phú");
ok("4 không tự ghi tên, số khách ra tin công khai", !v.join().includes("Sáu") && !v.join().includes("912345678"));
await d.getByRole("button", { name: "Xem lại rồi đăng" }).click();
await d.getByRole("button", { name: "Đăng tìm xe" }).click();
await d.waitForURL(/xe-cho\/[0-9a-f-]{36}/);
const trip = d.url().match(/xe-cho\/([0-9a-f-]{36})/)[1];
is("4 đơn nối với chuyến", sql(`select trip_id from shop_sales where id='${s2}'`), trip);
await d.goto(`${BASE}/cua-hang/ban/${s2}`);
ok("4 đơn báo đang tìm xe", (await d.getByTestId("carrier").innerText()).includes("Đang tìm xe"));
sql(`update haul_trips set status='booked', driver_id='${fid}', agreed_price=300000 where id='${trip}'; update shop_sales set ship_payer='shop' where id='${s2}'`);
await d.reload();
ok("4 có xe: hiện tên, số người chở, giá đã chốt", (await d.getByTestId("delivery").innerText()).includes("300.000đ") && (await d.getByTestId("carrier").getByRole("link", { name: /^Gọi/ }).getAttribute("href")) === "tel:+84912345678", await d.getByTestId("delivery").innerText());
is("4 đang có xe thì không đổi sang tự chở", asUser(did, `select sale_ship('${s2}', '{"ship":"tu_cho","to":"abc"}')`), "has_trip");
is("4 chuyến xong thì đơn thành đã giao, ghi chi", asUser(did, `select finish_haul_trip('${trip}')`) + sql(`select ship_state from shop_sales where id='${s2}'`) + sql(`select count(*) from money_entries where owner_id='${did}' and kind='xe_cho' and amount=300000`), "okxong1");
const s3 = await sell("Chú Năm", "U01", 5, async () => {
  await d.getByLabel("Tên người chở").fill("Anh Tám ba gác");
  await d.getByLabel("Số điện thoại người chở").fill("0987654321");
  await d.getByRole("textbox", { name: /Tiền chở/ }).fill("100");
  await d.getByText("Cửa hàng chịu").click();
  await d.getByText("Chưa trả").click();
});
ok("4 người chở quen: tên, số để gọi", (await d.getByTestId("carrier").innerText()).includes("Anh Tám ba gác, 0987654321"));
await d.getByRole("button", { name: "Đã giao" }).click();
await d.getByRole("button", { name: /Bấm nhầm/ }).waitFor();
is("4 cửa hàng chịu tiền chở thì ghi chi", sql(`select amount, note from money_entries where ref='${s3}'`), "100000|Chở hàng cho Chú Năm");
await d.goto(BASE + "/cua-hang/giao-hang");
await d.getByTestId("delivery").first().waitFor();
await shot(d, "04-giao-hang");
is("4 đã giao thì không còn trong cần giao", String(await d.getByTestId("delivery").count()), "1");

// 5. Sổ bán, kho, sổ thu chi
await d.goto(BASE + "/cua-hang/ban?loc=thieu");
await d.getByTestId("sale").first().waitFor();
ok("5 lọc khách còn thiếu", (await d.getByTestId("sale").count()) === 1 && (await d.getByTestId("owed-total").innerText()).includes("3.050.000đ"), await d.locator("main").innerText());
await d.goto(BASE + "/cua-hang/ban");
await d.getByTestId("sale").nth(2).waitFor();
await shot(d, "05-so-ban");
await d.goto(BASE + "/cua-hang/kho");
await d.getByTestId("stock-group").first().waitFor();
const lan = (await d.getByTestId("stock-group").filter({ hasText: "Phân lân" }).innerText()).replace(/\s+/g, " ");
ok("5 nhập 10 tấn, bán 1,5 tấn, còn 8,5 tấn", lan.includes("Nhập 200 bao (10 tấn) Bán 30 bao (1,5 tấn) Còn 170 bao (8,5 tấn)"), lan);
ok("5 hàng trong kho đáng giá bao nhiêu", (await d.getByTestId("stock-value").innerText()).includes("57,8 triệu"), await d.getByTestId("stock-value").innerText());
await shot(d, "06-kho");
const item = d.getByTestId("stock-item").filter({ hasText: "Kali Canada" });
await item.getByRole("button", { name: /Nhập thêm, đếm lại/ }).click();
await d.getByRole("dialog").locator("input[name=qty]").fill("40");
ok("5 nhập trên điện thoại: mặc định tính bao", (await d.getByRole("dialog").innerText()).replace(/\s+/g, " ").includes("Kho thành 40 bao (2 tấn)"), await d.getByRole("dialog").innerText());
await shot(d, "07-nhap-them");
await d.getByRole("dialog").getByRole("button", { name: "Tấn" }).click();
await d.getByRole("dialog").locator("input[name=qty]").fill("1,5");
ok("5 nhập trên điện thoại: đọc lại 30 bao", (await d.getByRole("dialog").innerText()).includes("Kho thành 30 bao"), await d.getByRole("dialog").innerText());
await d.getByRole("dialog").getByRole("button", { name: "Lưu" }).click();
await d.getByText("Đã nhập thêm 30 bao").waitFor();
is("5 kho có lại thì tự báo còn hàng", stock("K01") + sql(`select in_stock from supply_products where owner_id='${did}' and code='K01'`), "30t");
await d.goto(BASE + "/cua-hang/thu-chi");
const more = await d.getByTestId("ledger-more").innerText();
ok("5 sổ thu chi có tiền trong kho, khách thiếu", more.includes("57,8 triệu") && more.includes("3,1 triệu"), more);
ok("5 món bán trong tháng", /Phân lân[\s\S]*30 bao \(1,5 tấn\)/.test(await d.getByTestId("sold-items").innerText()), await d.getByTestId("sold-items").innerText());
await shot(d, "08-thu-chi");
await d.goto(BASE + "/cua-hang");
await d.getByTestId("my-product").first().waitFor();
ok("5 trang cửa hàng nhắc 1 đơn cần giao, hiện tồn", (await d.locator("main").innerText()).includes("1 cần giao") && (await d.locator("main").innerText()).includes("Trong kho còn 170 bao"));
await d.getByRole("link", { name: /^Phân bón/ }).click();
await d.getByRole("link", { name: "Lân (1)" }).click();
await d.waitForURL(/nhom=lan/);
await d.getByTestId("my-product").nth(1).waitFor({ state: "detached" });
is("5 lọc theo nhóm", String(await d.getByTestId("my-product").count()), "1");
await shot(d, "09-cua-hang");

// 6. Huỷ đơn: hàng về kho, bỏ tiền thu. Xoá khoản thu trong sổ thì đơn thành còn thiếu
sql(`delete from money_entries where ref='${s2}' and dir='thu'`);
is("6 xoá khoản thu: đơn thành còn thiếu", sql(`select paid, owed from shop_sales where id='${s2}'`), "0|4600000");
await d.goto(`${BASE}/cua-hang/ban/${sale}`);
await d.getByText("Ghi nhầm, hoặc khách trả lại hàng").click();
await d.getByRole("button", { name: "Huỷ đơn này" }).click();
await d.getByText("Đơn này đã huỷ").waitFor();
is("6 huỷ đơn: hàng về kho, bỏ tiền thu", `${stock("L01")},${stock("K01")},${sql(`select count(*) from money_entries where ref='${sale}'`)}`, "180,55,0");

// 7. Quyền
for (const t of ["supply_stock", "stock_moves", "stock_batches", "shop_sales", "shop_sale_items"]) is(`7 người khác không xem được ${t}`, asUser(fid, `select count(*) from ${t}`), "0");
ok("7 không ghi thẳng vào kho, sổ bán", ["insert into stock_moves (owner_id, product_id, kind, qty, on_date) values ('" + did + "','" + b0 + "','nhap',5,now())", `update shop_sales set paid=0 where id='${s3}'`, `delete from supply_stock`].every((q) => /ERROR/.test(asUser(did, q))));
is("7 người khác không đụng được đơn", ["pay_sale('" + s3 + "', 1000)", `cancel_sale('${s3}')`, `ship_state('${s3}','cho')`, `sale_ship('${s3}','{"ship":"lay"}')`, `link_sale_trip('${s3}','${trip}')`].map((q) => asUser(fid, `select ${q}`)).join(), "none,none,none,none,none");
ok("7 nông dân không nhập kho, ghi bán được", asUser(fid, `select receive_stock(gen_random_uuid(), '[{"id":"${b0}","add":5}]', null, null, false)`) === "not_dealer" && asUser(fid, `select add_sale('{"id":"22222222-2222-4222-8222-222222222222","items":[{"id":"${b0}","qty":1,"price":1}]}')`) === "not_dealer");
ok("7 không bán được món của người khác", /gone/.test(asUser(did, `select add_sale(jsonb_build_object('id', gen_random_uuid(), 'items', jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'qty', 1, 'price', 1))))`)));
ok("không lỗi trang", errs.length === 0, errs.join(" | "));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
await b.close();
process.exit(R.some((r) => r.startsWith("FAIL")) ? 1 : 0);
