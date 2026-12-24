// Trang Ruộng kiểu cảnh nông trại: mỗi thửa một cảnh vẽ, vuốt / bấm ‹ › qua thửa khác,
// chạm cảnh mở bảng xem cây (giai đoạn, việc sắp tới), từ đó mở thửa; ô cuối là Thêm thửa.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];

const F = sql("select id from profiles where phone='84912345678'");
sql(`update profiles set role='farmer' where id='${F}'`);
sql(`delete from plots where owner_id='${F}' and name like 'test-ruong%'`);
// 2 thửa: lúa còn 5 ngày (thu trước), xoài còn 60 ngày
sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date) values ('${F}','test-ruong lúa','lua',3,'cong',current_date-90,current_date+5)`);
sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date) values ('${F}','test-ruong xoài','xoai',2,'cong',current_date-60,current_date+60)`);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const c = await b.newContext({ ...devices["Pixel 7"] });
c.setDefaultTimeout(10000);
await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (r) => r.abort());
const p = await c.newPage();
p.on("pageerror", (e) => errs.push(e.message));
try {
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill("0912345678");
  await p.locator("input[name=agree]:visible").check();
  await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/trang-chu/);
  await p.goto(BASE + "/ruong-cua-toi");
  const strip = p.locator("[data-testid=plot-carousel]:visible");
  await strip.waitFor();
  const names = await strip.locator("article h2").allInnerTexts();
  const iL = names.findIndex((x) => x.includes("test-ruong lúa"));
  const iX = names.findIndex((x) => x.includes("test-ruong xoài"));
  ok("Mỗi thửa một cảnh, thửa sắp thu đứng trước", iL >= 0 && iX > iL, names.join("|"));
  const imgL = strip.locator("article").nth(iL).locator('[data-testid=plot-photo][src^="/nong-san/lua/"]');
  ok("Lúa dùng ảnh nông sản theo giai đoạn (sắp thu = ảnh 3)", (await imgL.count()) === 1 && (await imgL.getAttribute("src")) === "/nong-san/lua/3.webp");
  ok("Ảnh tải được", await imgL.evaluate((i) => i.complete && i.naturalWidth > 0));
  ok("Xoài cũng có ảnh nông sản", (await strip.locator("article").nth(iX).locator('[data-testid=plot-photo][src^="/nong-san/xoai/"]').count()) === 1);
  ok("Nhãn còn mấy ngày thu", (await strip.locator("article").nth(iL).innerText()).includes("Còn 5 ngày thu"));
  ok("Ô cuối là Thêm thửa", (await strip.locator("> a").last().getAttribute("href")) === "/ruong-cua-toi/them");
  await strip.locator("article").nth(iL).getByRole("button", { name: /^Trồng/ }).click();
  ok("Chạm giai đoạn Trồng: hình đổi qua cây mới trồng", (await imgL.getAttribute("src")) === "/nong-san/lua/1.webp");
  await p.screenshot({ path: "/tmp/xixao-shots/99-ruong-giai-doan.png" });
  // Bấm › tới thửa xoài
  for (let k = 0; k < iX; k++) {
    await p.getByRole("button", { name: "Thửa sau" }).click();
    await p.waitForTimeout(600);
  }
  ok("Bấm › qua thửa sau", (await p.locator("p:visible", { hasText: "Thửa" }).first().innerText()).includes(`${iX + 1} /`));
  // Chạm cảnh xoài → bảng xem cây
  await strip.locator("article").nth(iX).getByRole("button", { name: /Xem cây ở/ }).click();
  const dlg = p.getByRole("dialog", { name: "Cây ở test-ruong xoài" });
  await dlg.waitFor();
  const t = await dlg.innerText();
  ok("Bảng xem cây: tên cây, giai đoạn, việc sắp tới", t.includes("Xoài") && t.includes("Đang") && t.includes("Việc sắp tới"), t.slice(0, 80));
  await dlg.getByRole("button", { name: "Đóng" }).click();
  ok("Đóng bảng", (await dlg.count()) === 0);
  await strip.locator("article").nth(iX).getByRole("button", { name: /Xem cây ở/ }).click();
  await dlg.getByRole("link", { name: "Mở thửa này" }).click();
  await p.waitForURL(/\/ruong-cua-toi\/[0-9a-f-]{36}$/);
  ok("Mở thửa từ bảng", (await p.locator("h1:visible").innerText()).includes("test-ruong xoài"));
} catch (e) {
  ok("Lỗi không mong muốn", false, e.message.split("\n")[0]);
}
ok("Không lỗi JS", errs.length === 0, errs.join(" | "));
sql(`delete from plots where owner_id='${F}' and name like 'test-ruong%'`);
await b.close();
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
