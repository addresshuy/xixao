// Sổ tay nhà nông: trang chủ sổ tay, tìm kiếm, trang cây, trang bài, mọi bài mở được.
import { chromium, devices } from "playwright";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
const c = await b.newContext({ ...devices["Pixel 7"] }); c.setDefaultTimeout(10000);
await c.route(/api\.open-meteo\.com/, (r) => r.abort());
const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
process.on("uncaughtException", async (e) => { console.log(R.join("\n")); console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), p.url()); await p.screenshot({ path: "/tmp/fail.png", fullPage: true }); process.exit(1); });

await p.goto(BASE + "/dang-nhap");
await p.locator("#phone:visible").fill("0912345678");
await p.locator("input[name=agree]:visible").check(); await p.getByRole("button", { name: "Gửi mã" }).click();
await p.locator("#otp:visible").fill("123456");
await p.getByRole("button", { name: "Xác nhận" }).click();
await p.waitForURL(/chon-vai-tro|ho-so|trang-chu/);
if (p.url().includes("chon-vai-tro")) { await p.getByRole("button", { name: /^Nông dân/ }).click(); await p.waitForURL(/ho-so|trang-chu/); }

// 1. Trang sổ tay
await p.goto(BASE + "/so-tay");
ok("tiêu đề Sổ tay nhà nông", await seen(p.getByRole("heading", { name: /Sổ tay nhà nông/ })));
ok("có mục Kiến thức chung", await seen(p.getByRole("heading", { name: "Kiến thức chung" })));
ok("bài Đất phèn ở trang sổ tay", await seen(p.locator("a[href='/so-tay/bai/dat-phen']:visible")));
ok("ô Lúa ghi số bài", await seen(p.locator("a[href='/so-tay/lua']:visible", { hasText: /3 bài/ })));
await p.screenshot({ path: SHOT + "wiki-1-so-tay.png", fullPage: true });

// 2. Tìm không dấu: ra cả bài và sâu bệnh
await p.goto(BASE + "/so-tay?q=phen");
ok("tìm 'phen' ra bài đất phèn", await seen(p.locator("a[href='/so-tay/bai/dat-phen']:visible")));
await p.goto(BASE + "/so-tay?q=ray");
ok("tìm 'ray' ra rầy nâu", await seen(p.locator("a[href='/so-tay/lua/ray-nau']:visible")));
await p.goto(BASE + "/so-tay?q=" + encodeURIComponent("bón đón đòng"));
ok("tìm 'bón đón đòng' ra bài phân lúa", await seen(p.locator("a[href='/so-tay/bai/lua-phan']:visible")));
await p.screenshot({ path: SHOT + "wiki-2-tim.png", fullPage: true });
await p.goto(BASE + "/so-tay?q=xyzxyz");
ok("tìm không thấy có lời nhắc", await seen(p.getByText(/Không thấy/)));

// 3. Trang cây: bài cách làm + sâu bệnh
await p.goto(BASE + "/so-tay/lua");
ok("trang lúa có mục Cách làm", await seen(p.getByRole("heading", { name: /Cách làm/ })));
ok("trang lúa có 3 bài", (await p.locator("a[href^='/so-tay/bai/']:visible").count()) === 3);
ok("trang lúa vẫn có sâu bệnh", await seen(p.locator("a[href='/so-tay/lua/ray-nau']:visible")));
ok("dòng rầy nâu có ảnh thật", await seen(p.locator("a[href='/so-tay/lua/ray-nau']:visible img[src^='/sau-benh/']")));
await p.screenshot({ path: SHOT + "wiki-3-lua.png", fullPage: true });

// 3b. Trang sâu bệnh: ảnh thật + ghi nguồn, ảnh tải được
await p.goto(BASE + "/so-tay/lua/ray-nau");
const gal = p.locator("[data-testid='pest-photos']:visible");
ok("trang rầy nâu có ảnh thật", (await gal.locator("img").count()) >= 2);
ok("ảnh có ghi tác giả + giấy phép", await seen(gal.getByText(/Ảnh: .+ · CC/).first()));
const broken = await p.evaluate(async () => {
  const imgs = [...document.querySelectorAll("img[src^='/sau-benh/']")];
  await Promise.all(imgs.map((i) => (i.loading = "eager", i.decode().catch(() => {}))));
  return imgs.filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src"));
});
ok("ảnh sâu bệnh tải được", broken.length === 0, broken.join(","));
await p.screenshot({ path: SHOT + "wiki-3b-ray-nau.png", fullPage: true });
await p.goto(BASE + "/so-tay/lua/kho-van");
ok("loại chưa có ảnh vẫn hiện bình thường", (await p.locator("[data-testid='pest-photos']").count()) === 0 && await seen(p.getByRole("heading", { name: /Dấu hiệu/ })));
await p.goto(BASE + "/so-tay/lua");

// 4. Trang bài
await p.locator("a[href='/so-tay/bai/lua-phan']:visible").click();
await p.waitForURL("**/so-tay/bai/lua-phan");
ok("bài phân lúa có tiêu đề", await seen(p.getByRole("heading", { name: /Bón phân cho lúa/ })));
ok("bài có mục Các đợt bón", await seen(p.getByRole("heading", { name: /Các đợt bón/ })));
ok("bài có Đọc thêm", await seen(p.getByRole("heading", { name: "Đọc thêm" })));
ok("bài có nút sâu bệnh lúa", await seen(p.locator("a[href='/so-tay/lua#sau-benh']:visible")));
await p.screenshot({ path: SHOT + "wiki-4-bai.png", fullPage: true });
await p.locator("a[href='/so-tay/bai/phan-bon-co-ban']:visible").click();
await p.waitForURL("**/so-tay/bai/phan-bon-co-ban");
ok("bấm Đọc thêm mở bài chung", await seen(p.getByRole("heading", { name: /Hiểu phân bón/ })));
await p.goto(BASE + "/so-tay/bai/thuoc-an-toan");
await p.screenshot({ path: SHOT + "wiki-5-thuoc.png", fullPage: true });

// 5. Mọi bài đều mở được; bài lạ ra 404
const slugs = await (await p.goto(BASE + "/so-tay")).text().then(() => p.$$eval("a[href^='/so-tay/']", (as) => as.map((a) => a.getAttribute("href"))));
const crops = [...new Set(slugs.filter((h) => /^\/so-tay\/[a-z_]+$/.test(h)))];
const all = new Set(slugs.filter((h) => h.startsWith("/so-tay/bai/")));
for (const cr of crops) { await p.goto(BASE + cr); for (const h of await p.$$eval("a[href^='/so-tay/bai/']", (as) => as.map((a) => a.getAttribute("href")))) all.add(h); }
let bad = [];
for (const h of all) { const r = await p.goto(BASE + h); if (r.status() !== 200 || !(await seen(p.locator("h1:visible")))) bad.push(h); }
ok(`mở được hết ${all.size} bài`, bad.length === 0 && all.size >= 28, bad.join(","));
await p.goto(BASE + "/so-tay/bai/khong-co");
ok("bài không có báo không tìm thấy", await seen(p.getByText("Không tìm thấy trang này")));

ok("không lỗi JS", errs.length === 0, errs.join(" | "));
await b.close();
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
