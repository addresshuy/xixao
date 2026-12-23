// Thuốc & phân (migration 0028): thuốc cho từng sâu bệnh (giá, tiền / công, cách ly, xếp), chất cấm,
// lịch bón phân theo thửa (số công, đợt đang tới), giá thuốc / phân bà con báo + đại lý, ghi lần phun vào thửa
// (tự tính tiền, ngày cách ly, cộng vào Chi), nhật ký hiện trên tin bán ở chợ, ẩn / xoá, RLS.
// Cần 0912345678 = chủ ruộng, 0900000002 = thương lái (như market.mjs).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const asUser = (uid, q) =>
  execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);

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
let cur;
process.on("uncaughtException", async (e) => {
  console.log(R.join("\n"));
  console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url());
  await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true });
  process.exit(1);
});

const f = await session("0912345678");
const t = await session("0900000002");
const fid = sql("select id from profiles where phone='84912345678'");
const bid = sql("select id from profiles where phone='84900000002'");
sql(`update profiles set role='farmer', full_name=coalesce(full_name,'Chú Tư'), lat=10.031, lng=105.781, district='Phong Điền', commune='Tân Phú', is_banned=false where id='${fid}'`);
sql(`update profiles set role='buyer', full_name=coalesce(full_name,'Anh Năm'), lat=10.035, lng=105.785, district='Phong Điền', commune='Tân Phú', is_banned=false where id='${bid}'`);
// Dọn bài trước
sql(`delete from input_price_reports where author_id in ('${fid}','${bid}')`);
sql(`delete from plots where owner_id='${fid}' and name like 'TT %'`);
// Thửa lúa 5 công đang ngày 45, thu sau 50 ngày; tin bán gắn thửa, bán sau 60 ngày
const pid = sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date, status) values ('${fid}', 'TT Lúa sau nhà', 'lua', 5, 'cong', (now() at time zone 'Asia/Ho_Chi_Minh')::date - 45, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 50, 'growing') returning id`).split("\n")[0];
const lid = sql(`insert into produce_listings (owner_id, plot_id, crop, crop_label, quantity_kg, price_per_kg, ready_from, commune, district, lat, lng) values ('${fid}', '${pid}', 'lua', 'Lúa', 3000, 7500, current_date + 60, 'Tân Phú', 'Phong Điền', 10.031, 105.781) returning id`).split("\n")[0];
sql(`update plots set status='harvested' where owner_id='${fid}' and id<>'${pid}' and status='growing' and name like 'TT %'`);

// 1. Trang Thuốc & phân: lối vào từ Sổ tay, mặc định cây của thửa, rầy nâu có giá / công và dấu Đúng lúc
cur = f;
await f.goto(BASE + "/so-tay");
await f.getByTestId("thuoc-entry").click();
await f.waitForURL(/\/thuoc/);
ok("1 vào từ Sổ tay", await seen(f.getByRole("heading", { name: /Thuốc & phân/ })));
ok("1 mặc định lúa", (await f.locator("a[aria-current=true]").first().textContent())?.includes("Lúa"));
const ray = f.getByTestId("thuoc-pest-ray-nau");
ok("1 rầy nâu có tiền / công", /\d+–\d+ ngàn/.test((await ray.textContent()) ?? ""), await ray.textContent());
ok("1 dấu Đúng lúc", (await ray.textContent())?.includes("Đúng lúc"));
await f.screenshot({ path: SHOT + "thuoc-1-trang.png", fullPage: true });
await f.getByRole("link", { name: /Xoài/ }).first().click();
await f.waitForURL(/cay=xoai/);
ok("1 đổi cây xoài", await seen(f.getByText("Sâu bệnh hay gặp trên xoài")));

// 2. Thuốc trị rầy nâu: 3 hoạt chất, giá ước, xếp cách ly ngắn, chất cấm
await f.goto(BASE + "/thuoc/lua/ray-nau");
ok("2 có 3 thuốc", (await f.locator("[data-testid^=drug-]").count()) === 3);
ok("2 rẻ nhất lên đầu", (await f.locator("[data-testid^=drug-]").first().getAttribute("data-testid")) === "drug-dinotefuran");
ok("2 giá ước khi chưa ai báo", (await f.getByTestId("drug-pymetrozine").textContent())?.includes("giá ước"));
await f.getByRole("link", { name: "Cách ly ngắn" }).click();
await f.waitForURL(/xep=cach-ly/);
ok("2 xếp cách ly: buprofezin cuối", (await f.locator("[data-testid^=drug-]").last().getAttribute("data-testid")) === "drug-buprofezin");
ok("2 cảnh báo chất cấm", (await f.getByTestId("banned").textContent())?.includes("Fipronil"));
await f.screenshot({ path: SHOT + "thuoc-2-ray-nau.png", fullPage: true });

// 3. Báo giá thuốc: chủ ruộng 26 ngàn ở Đại lý Ba Tư, thương lái 30 ngàn → trung vị 28.000, rẻ nhất 26.000
await f.getByTestId("drug-pymetrozine").getByRole("link", { name: "So giá" }).click();
await f.waitForURL(/thuoc\/gia\?mon=pymetrozine/);
ok("3 chưa có giá báo", (await f.getByTestId("input-summary").textContent())?.includes("Chưa có ai"));
await f.getByRole("button", { name: /Báo giá tôi vừa mua/ }).click();
await f.locator("input[name=price]").fill("26");
await f.locator("input[name=shop]").fill("Đại lý Ba Tư");
await f.getByRole("button", { name: "Gửi giá" }).click();
await f.waitForURL(/da-bao=1/);
ok("3 báo xong", await seen(f.getByText("Cảm ơn bạn đã báo giá")));
cur = t;
await t.goto(BASE + "/thuoc/gia?mon=pymetrozine");
await t.getByRole("button", { name: /Báo giá tôi vừa mua/ }).click();
await t.locator("input[name=price]").fill("30000");
await t.locator("input[name=shop]").fill("Cửa hàng VTNN Tân Hòa");
await t.getByRole("button", { name: "Gửi giá" }).click();
await t.waitForURL(/da-bao=1/);
const sum = (await t.getByTestId("input-summary").textContent()) ?? "";
ok("3 rẻ nhất 26.000", sum.includes("26.000đ"), sum);
ok("3 trung bình 28.000", sum.includes("28.000đ"));
ok("3 2 người báo", sum.includes("2 người báo"));
const shops = (await t.getByTestId("input-shops").textContent()) ?? "";
ok("3 đại lý rẻ nhất trước", shops.indexOf("Ba Tư") < shops.indexOf("Tân Hòa") && shops.includes("Rẻ nhất"));
await t.screenshot({ path: SHOT + "thuoc-3-gia.png", fullPage: true });
// Báo lại trong ngày thì sửa giá, giá sai bị chặn
await t.getByRole("button", { name: /Báo giá tôi vừa mua/ }).click();
await t.locator("input[name=price]").fill("abc");
await t.getByRole("button", { name: "Gửi giá" }).click();
ok("3 giá sai báo lỗi", await seen(t.getByRole("alert")));
ok("3 RLS không thấy tin người khác", asUser(bid, `select count(*) from input_price_reports where author_id='${fid}'`).endsWith("0"));
ok("3 RPC chặn món lạ", asUser(bid, "select public.report_input_price('DROP TABLE', 20000, null)").includes("bad_item"));

// 4. Giá báo dùng trên trang thuốc
cur = f;
await f.goto(BASE + "/thuoc/lua/ray-nau");
const py = (await f.getByTestId("drug-pymetrozine").textContent()) ?? "";
ok("4 dùng giá bà con báo", py.includes("28.000đ") && py.includes("bà con báo"), py);

// 5. Phân bón theo thửa: 5 công, 4 đợt, đợt đón đòng đang tới, + 1 công
await f.goto(BASE + "/thuoc/phan?cay=lua");
ok("5 lấy diện tích thửa", (await f.getByTestId("fert-cong").textContent())?.includes("5 công"));
ok("5 4 đợt bón", (await f.getByTestId("fert-step").count()) === 4);
ok("5 đợt đón đòng đang tới", (await f.getByTestId("fert-step").nth(3).textContent())?.includes("Bón đợt này"));
const total5 = await f.getByTestId("fert-total").textContent();
await f.getByRole("link", { name: "Thêm 1 công" }).click();
await f.waitForURL(/cong=6/);
ok("5 thêm công thì tổng tăng", (await f.getByTestId("fert-total").textContent()) !== total5, `${total5}`);
await f.screenshot({ path: SHOT + "thuoc-5-phan.png", fullPage: true });

// 6. Ghi lần phun từ thẻ thuốc: điền sẵn, tự tính 8 gói, 224.000đ, cách ly 7 ngày đủ
await f.goto(BASE + "/thuoc/lua/ray-nau");
await f.getByTestId("drug-pymetrozine").getByRole("link", { name: "Ghi lần phun" }).click();
await f.waitForURL(/thuoc\/ghi/);
ok("6 điền sẵn thuốc", (await f.locator("select[name=item]").inputValue()) === "pymetrozine");
ok("6 điền sẵn sâu bệnh", (await f.locator("select[name=pest]").inputValue()) === "ray-nau");
ok("6 tự tính số gói", (await f.locator("input[name=qty]").inputValue()) === "8");
ok("6 tự tính tiền", (await f.locator("input[name=cost]").inputValue()) === "224000");
ok("6 cách ly đủ", (await f.getByTestId("phi-note").textContent())?.includes("đã ngưng thuốc đủ ngày"));
await f.screenshot({ path: SHOT + "thuoc-6-ghi.png", fullPage: true });
await f.getByRole("button", { name: /Lưu/ }).click();
await f.waitForURL(new RegExp(`ruong-cua-toi/${pid}`));
ok("6 về trang thửa, mở nhật ký", await seen(f.getByText("Đã ghi vào nhật ký thửa")));
ok("6 hiện ngày an toàn", (await f.getByTestId("safe-from").textContent())?.includes("ngưng thuốc đủ"));
ok("6 cộng vào Chi", sql(`select amount from plot_costs where plot_id='${pid}' and kind='thuoc'`) === "224000");
await f.screenshot({ path: SHOT + "thuoc-6-thua.png", fullPage: true });
// Ghi bón phân từ trang phân
await f.goto(BASE + "/thuoc/phan?cay=lua");
await f.getByRole("link", { name: "Ghi đã bón đợt này" }).click();
await f.waitForURL(/loai=phan/);
ok("6 ghi bón điền sẵn urê 15 kg", (await f.locator("select[name=item]").inputValue()) === "ure" && (await f.locator("input[name=qty]").inputValue()) === "15");
await f.getByRole("button", { name: /Lưu/ }).click();
await f.waitForURL(new RegExp(`ruong-cua-toi/${pid}`));
ok("6 bón phân vào Chi", sql(`select count(*) from plot_costs where plot_id='${pid}' and kind='phan'`) === "1");

// 7. Thương lái xem tin bán: thấy nhật ký và đủ cách ly; không đọc được bảng nhật ký trực tiếp
cur = t;
await t.goto(BASE + `/cho/${lid}`);
const diary = (await t.getByTestId("farm-diary").textContent()) ?? "";
ok("7 thấy nhật ký trên tin bán", diary.includes("Chess 50WG") && diary.includes("Urê"), diary.slice(0, 120));
ok("7 đủ cách ly khi bán", (await t.getByTestId("diary-phi").textContent())?.includes("Đã ngưng thuốc đủ ngày"));
ok("7 không hiện tiền", !diary.includes("224"));
ok("7 RLS chặn đọc thẳng", asUser(bid, `select count(*) from plot_inputs where plot_id='${pid}'`).endsWith("0"));
await t.screenshot({ path: SHOT + "thuoc-7-cho.png", fullPage: true });

// 8. Chủ ruộng ẩn lần phun → người mua không thấy; thu sớm → cảnh báo chưa đủ cách ly
cur = f;
await f.goto(BASE + `/ruong-cua-toi/${pid}?mo=nhat-ky`);
for (let i = 0; i < 2; i++) {
  await f.getByRole("button", { name: /Người mua thấy, tắt/ }).first().click();
  await f.waitForTimeout(800);
}
ok("8 cả 2 dòng đang ẩn", (await f.getByRole("button", { name: /Đang ẩn, cho thấy/ }).count()) === 2);
cur = t;
await t.goto(BASE + `/cho/${lid}`);
ok("8 ẩn hết thì người mua không thấy nhật ký", (await t.getByTestId("farm-diary").count()) === 0);
sql(`update plot_inputs set public=true where plot_id='${pid}'`);
sql(`update plots set harvest_date=current_date + 3 where id='${pid}'`);
cur = f;
await f.goto(BASE + `/ruong-cua-toi/${pid}?mo=nhat-ky`);
ok("8 thu sớm báo chưa đủ cách ly", (await f.getByTestId("safe-from").textContent())?.includes("chưa ngưng thuốc đủ"));

// 9. Xoá lần phun xoá luôn khoản chi
const before = sql(`select count(*) from plot_costs where plot_id='${pid}'`);
await f.getByRole("button", { name: /^Xoá Chess/ }).click();
await f.waitForTimeout(800);
ok("9 xoá kèm khoản chi", Number(sql(`select count(*) from plot_costs where plot_id='${pid}'`)) === Number(before) - 1);
ok("9 còn 1 dòng nhật ký", sql(`select count(*) from plot_inputs where plot_id='${pid}'`) === "1");

ok("không lỗi trang", errs.length === 0, errs.join(" | "));
// Dọn
sql(`delete from produce_listings where id='${lid}'`);
sql(`delete from plots where id='${pid}'`);
sql(`delete from input_price_reports where author_id in ('${fid}','${bid}')`);
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
await b.close();
