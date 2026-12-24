// Tiến độ mùa vụ theo lịch (tới giai đoạn mới tích, thuê người; chưa tới thì xem, thêm, sửa việc),
// ghi giống (báo thiếu ô nào, giữ chữ đã gõ), trang đang mở là bản cũ, trang báo lỗi, ô ngày không lệch.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const sql = (q) => execSync("psql -qAt postgresql://postgres:postgres@127.0.0.1:54322/postgres", { input: q }).toString().trim();
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const c = await b.newContext({ ...devices["Pixel 7"] }); c.setDefaultTimeout(10000);
await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (r) => r.abort());
const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
process.on("uncaughtException", async (e) => { console.log(R.join("\n")); console.log("ERROR", e.message.split("\n").slice(0, 12).join("\n"), p.url()); await p.screenshot({ path: "/tmp/fail.png", fullPage: true }); process.exit(1); });

const F = sql("select id from profiles where phone='84912345678'");
sql(`update profiles set role='farmer' where id='${F}'; delete from plots where owner_id='${F}' and name like 'test-mv%';`);
const VN = "(now() at time zone 'Asia/Ho_Chi_Minh')::date";
const mk = (name, crop, from, to) => sql(`insert into plots (owner_id, name, crop, start_date, harvest_date) values ('${F}','${name}','${crop}',${VN}${from},${VN}+${to}) returning id`);
const RICE = mk("test-mv lúa", "lua", "-10", 90);
const LATER = mk("test-mv chưa tới", "bap", "+30", 100);

await p.goto(BASE + "/dang-nhap");
await p.locator("#phone:visible").fill("0912345678");
await p.locator("input[name=agree]:visible").check(); await p.getByRole("button", { name: "Gửi mã" }).click();
await p.locator("#otp:visible").fill("123456");
await p.getByRole("button", { name: "Xác nhận" }).click();
await p.waitForURL((u) => !u.pathname.startsWith("/dang-nhap"));

// 1. Tiến độ mùa vụ
await p.goto(`${BASE}/ruong-cua-toi/${RICE}`);
const prog = p.getByRole("region", { name: "Tiến độ theo giai đoạn" }).filter({ visible: true });
await prog.waitFor();
const hire = prog.getByRole("button", { name: /^Thuê người cho/ }), tick = prog.getByRole("button", { name: /^Tích đã xong/ });
ok("Đang ở Chăm sóc theo lịch, dù việc trước chưa tích", await seen(prog.getByRole("button", { name: "Chăm sóc, đang làm" })));
ok("Giai đoạn trước báo còn việc", await seen(prog.getByRole("button", { name: "Chuẩn bị, còn việc chưa làm" })));
ok("Tới giai đoạn: có ô tích và thuê người", (await tick.count()) > 0 && (await hire.count()) === 1);
await prog.screenshot({ path: SHOT + "90-tien-do-dang-toi.png" });
const photo = prog.getByTestId("stage-photo");
ok("Hình cây theo giai đoạn: Chăm sóc = hình 2", (await photo.getAttribute("src")) === "/nong-san/lua/2.webp");
await prog.getByRole("button", { name: "Thu hoạch, chưa tới" }).click();
ok("Hình cây theo giai đoạn: Thu hoạch = hình 3", (await photo.getAttribute("src")) === "/nong-san/lua/3.webp");
ok("Chưa tới: ghi rõ Chưa tới, vẫn thấy việc", (await seen(prog.getByText("Chưa tới", { exact: true }))) && (await seen(prog.getByText(/gặt lúa/))));
ok("Chưa tới: không có ô tích, không thuê người", (await tick.count()) === 0 && (await hire.count()) === 0);
await prog.screenshot({ path: SHOT + "91-tien-do-chua-toi.png" });

// Thêm và sửa việc của giai đoạn chưa tới, cây trong danh sách
await prog.getByRole("link", { name: "Thêm, sửa việc" }).click();
await p.waitForURL(/sua-viec\?gd=th/);
ok("Chỉ hiện việc của giai đoạn đang xem", (await seen(p.getByRole("button", { name: /^Sửa việc: Thu hoạch/ }))) && (await p.getByRole("button", { name: /^Sửa việc:/ }).filter({ visible: true }).count()) === 1);
await p.getByRole("button", { name: /^Sửa việc: Thu hoạch/ }).click();
ok("Ngày thu hoạch không sửa ở đây", await seen(p.getByText("đi theo ngày thu hoạch của thửa")));
await p.getByLabel("Tên việc").filter({ visible: true }).fill("Gặt lúa bằng máy");
await p.getByRole("button", { name: "Xong", exact: true }).click();
await p.getByRole("button", { name: "Thêm việc của tôi" }).click();
await p.locator("#new_task").fill("Phơi lúa");
await p.locator("#new_day").fill(sql(`select ${VN}+92`));
await p.getByRole("button", { name: "Thêm việc này" }).click();
await p.screenshot({ path: SHOT + "92-sua-viec.png", fullPage: true });
await p.getByRole("button", { name: "Lưu lịch việc" }).click();
await p.waitForURL(/\?gd=th#tien-do/);
ok("Lưu xong quay lại đúng giai đoạn", (await seen(prog.getByText("Gặt lúa bằng máy"))) && (await seen(prog.getByText("Phơi lúa"))));
const ct = JSON.parse(sql(`select custom_tasks from plots where id='${RICE}'`));
ok("Việc của giai đoạn khác còn nguyên", ct.length === 10 && ct.at(-1).title === "Phơi lúa" && ct.at(-1).day === 102, ct.map((t) => t.title).join("|"));
await p.goto(`${BASE}/ruong-cua-toi/${RICE}`);
await tick.first().click();
ok("Tích việc sau khi đã sửa lịch", await seen(prog.getByRole("button", { name: /^Bỏ tích/ })));

await p.goto(`${BASE}/ruong-cua-toi/${LATER}`);
await prog.getByText("Chưa tới", { exact: true }).waitFor();
ok("Chưa tới mùa: thẻ Việc tiếp theo cũng không có Thuê người", (await p.getByRole("link", { name: "Thuê người", exact: true }).filter({ visible: true }).count()) === 0 && (await tick.count()) === 0);

// 2. Ghi giống
const dlg = p.getByRole("dialog", { name: "Giống đang trồng" });
const variety = () => sql(`select variety::text from plots where id='${RICE}'`);
await p.goto(`${BASE}/ruong-cua-toi/${RICE}?mo=giong`);
await dlg.locator("[name=v_company]").fill("Trại giống Cô Tư");
await dlg.locator("[name=seed_price]").fill("ba chục");
await dlg.getByRole("button", { name: "Lưu giống" }).click();
ok("Thiếu tên: báo ngay dưới ô", (await seen(dlg.getByText("Bạn chưa ghi tên giống."))) && (await dlg.locator("[name=v_name]").evaluate((e) => e === document.activeElement)));
ok("Giá gõ chữ: báo rõ", await seen(dlg.getByText("Giá chỉ gõ số thôi")));
ok("Chữ đã gõ còn nguyên", (await dlg.locator("[name=v_company]").inputValue()) === "Trại giống Cô Tư" && variety() === "");
await p.screenshot({ path: SHOT + "93-giong-thieu-ten.png" });
await dlg.locator("[name=v_name]").fill("OM 5451");
await dlg.locator("[name=seed_price]").fill("30");
await dlg.getByRole("button", { name: "Lưu giống" }).click();
ok("Có giá mà thiếu lượng: báo thêm", await seen(dlg.getByText("Bạn ghi thêm giá này mua được bao nhiêu")));
await dlg.locator("[name=seed_qty]").fill("1 ký");

// 3. App lên bản mới giữa chừng: đổi mã hành động thành mã máy chủ không có, như thật
const stale = (r) => r.request().headers()["next-action"] ? r.continue({ headers: { ...r.request().headers(), "next-action": "40" + "ab".repeat(20) } }) : r.continue();
await p.route("**/ruong-cua-toi/**", stale);
await dlg.getByRole("button", { name: "Lưu giống" }).click();
const notice = p.getByTestId("stale-notice");
ok("Báo app vừa có bản mới, không văng trang lỗi", (await seen(notice.getByText("Chữ bạn vừa gõ vẫn còn"))) && (await p.getByTestId("error-page").count()) === 0);
await p.screenshot({ path: SHOT + "94-ban-moi.png" });
await p.unroute("**/ruong-cua-toi/**", stale);
await notice.getByRole("button", { name: "Tải lại trang" }).click();
await p.waitForFunction(() => document.querySelector("dialog[open] [name=v_name]")?.value === "OM 5451");
ok("Tải lại xong chữ vẫn còn", (await dlg.locator("[name=v_company]").inputValue()) === "Trại giống Cô Tư" && (await dlg.locator("[name=seed_qty]").inputValue()) === "1 ký");
await dlg.getByRole("button", { name: "Lưu giống" }).click();
ok("Lưu được", (await seen(dlg.getByText("Đã lưu giống"))) && JSON.parse(variety()).seed_price === 30000);
await dlg.getByRole("button", { name: "Xoá giống này" }).click();
await dlg.getByRole("button", { name: "Xoá", exact: true }).click();
ok("Xoá giống có hỏi lại", (await seen(dlg.getByRole("button", { name: "Lưu giống" }))) && variety() === "");

// Mất mạng lúc lưu
await dlg.locator("[name=v_name]").fill("OM 18");
await c.setOffline(true);
await dlg.getByRole("button", { name: "Lưu giống" }).click();
ok("Mất mạng: báo trong form, chữ còn", (await seen(dlg.getByText("vì mất mạng"))) && (await dlg.locator("[name=v_name]").inputValue()) === "OM 18");
await c.setOffline(false);

// Ô giá và số lượng trong Thu chi
await p.goto(`${BASE}/ruong-cua-toi/${RICE}?mo=thu`);
const money = p.getByRole("dialog", { name: "Thu chi, lời lỗ" });
ok("Ghi rõ chưa có giá bán cây gì", await seen(money.getByText("Chưa có giá bán Lúa")));
const gia = money.locator("input[name=price]"), sl = money.getByLabel("Dự kiến thu", { exact: true }), boxes = money.getByTestId("number-box");
for (const fs of ["", "rat_to"]) {
  await p.evaluate((v) => (v ? (document.documentElement.dataset.fs = v) : delete document.documentElement.dataset.fs), fs);
  const [g, q] = [await boxes.nth(0).boundingBox(), await boxes.nth(1).boundingBox()];
  ok(`Ô giá và ô số lượng thẳng hàng${fs ? " (chữ rất to)" : ""}`, Math.abs(g.x - q.x) < 1 && Math.abs(g.height - q.height) < 1 && Math.abs(g.width - q.width) < 1, JSON.stringify([g, q]));
}
await p.evaluate(() => delete document.documentElement.dataset.fs);
await money.getByRole("button", { name: "Lưu giá" }).click();
ok("Chưa ghi giá thì nhắc", await seen(money.getByText("Bạn chưa ghi giá bán.")));
await gia.fill("8,5");
await sl.fill("2500");
await money.getByRole("button", { name: "Tấn", exact: true }).click();
ok("Đọc lại đúng giá và số lượng", (await seen(money.getByText("= 8.500 đồng một Kg"))) && (await seen(money.getByText("= 2.500 Kg"))));
ok("Đổi Kg sang Tấn tự tính lại", (await sl.inputValue()) === "2,5");
ok("Thu dự kiến", (await money.getByTestId("expected-income").innerText()).includes("21,3 triệu"));
await money.getByTestId("expected-income").scrollIntoViewIfNeeded();
await p.screenshot({ path: SHOT + "98-thu-chi.png" });
await money.getByRole("button", { name: "Lưu giá" }).click();
ok("Lưu đúng số ký", (await seen(money.getByText("Đã lưu giá"))) && sql(`select price_per_kg::int || '|' || expected_kg::int from plots where id='${RICE}'`) === "8500|2500");
// Khoản chi: chọn Ngàn hay Triệu, đọc lại đủ số đồng
await money.getByRole("button", { name: "Phân bón" }).click();
const tien = money.getByLabel("Số tiền", { exact: true });
await tien.fill("1500");
ok("1500 Ngàn đọc là 1,5 triệu", await seen(money.getByText("= 1.500.000 đồng (1,5 triệu)")));
await tien.fill("350000");
ok("Gõ đủ số thì hiểu là đồng", await seen(money.getByText("= 350.000 đồng")));
await tien.fill("1,5");
await money.getByRole("button", { name: "Triệu", exact: true }).click();
ok("1,5 Triệu đọc đủ số", await seen(money.getByText("= 1.500.000 đồng (1,5 triệu)")));
await tien.scrollIntoViewIfNeeded();
await p.screenshot({ path: SHOT + "101-ghi-chi.png" });
await money.getByRole("button", { name: "Lưu khoản chi" }).click();
ok("Lưu khoản chi đúng số", (await seen(money.getByText("Đã ghi khoản chi"))) && sql(`select amount::int from plot_costs where plot_id='${RICE}'`) === "1500000");

// 4. Nút không có form riêng (ô tích): trang báo lỗi có nút Tải lại trang
await p.goto(`${BASE}/ruong-cua-toi/${RICE}`);
await p.route("**/ruong-cua-toi/**", stale);
await tick.first().click();
const page = p.getByTestId("error-page").filter({ visible: true });
ok("Trang báo lỗi: app vừa có bản mới", await seen(page.getByText("App vừa có bản mới")));
await p.screenshot({ path: SHOT + "95-trang-loi-ban-moi.png" });
await p.unroute("**/ruong-cua-toi/**", stale);
await page.getByRole("button", { name: "Tải lại trang" }).click();
ok("Tải lại là dùng tiếp được", await seen(prog));
// Máy chủ trả lỗi
const broken = (r) => r.request().headers()["next-action"] ? r.fulfill({ status: 500, contentType: "text/plain", body: "loi" }) : r.continue();
await p.route("**/ruong-cua-toi/**", broken);
await tick.first().click();
ok("Trang báo lỗi chung", (await seen(page.getByText("Lỗi do app, không phải do bạn"))) && (await seen(page.getByRole("link", { name: "Về Tin xóm" }))));
await p.screenshot({ path: SHOT + "96-trang-loi.png" });
await p.unroute("**/ruong-cua-toi/**", broken);

// 5. Ô ngày ở Thêm thửa
await p.goto(BASE + "/ruong-cua-toi/them");
for (const fs of ["", "rat_to"]) {
  if (fs) await p.evaluate((v) => (document.documentElement.dataset.fs = v), fs);
  await p.locator("label", { hasText: "Cây khác" }).click();
  const box = async (id) => p.locator(id + ":visible").boundingBox();
  const [s, h, n] = [await box("#start_date"), await box("#harvest_date"), await box("#name")];
  ok(`Hai ô ngày thẳng hàng, bằng ô khác${fs ? " (chữ rất to)" : ""}`, s.x === h.x && s.width === h.width && s.width === n.width && s.height === h.height);
}
await p.evaluate(() => delete document.documentElement.dataset.fs);
await p.locator("label", { hasText: "Lúa" }).first().click();
await p.locator("#start_date:visible").scrollIntoViewIfNeeded();
await p.screenshot({ path: SHOT + "97-o-ngay.png" });

ok("Không lỗi lạ trên trang", errs.filter((e) => !/Server Action|unexpected response|Failed to fetch/i.test(e)).length === 0, errs.join(" | ").slice(0, 300));
sql(`delete from plots where owner_id='${F}' and name like 'test-mv%'; delete from app_errors where path like '/ruong-cua-toi/%' and created_at > now() - interval '10 minutes';`);
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
await b.close();
