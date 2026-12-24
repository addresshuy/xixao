import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim().split("\n")[0];
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l, t = 8000) => l.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
async function session(phone, re = /trang-chu/) {
  const c = await b.newContext({ ...devices["Pixel 7"] }); c.setDefaultTimeout(10000);
  await c.route(/api\.open-meteo\.com/, (r) => r.abort());
  const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill(phone);
  await p.locator("input[name=agree]:visible").check(); await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(re);
  return p;
}
let cur;
process.on("uncaughtException", async (e) => { console.log(R.join("\n")); console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url()); await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true }); process.exit(1); });

const fid = sql("select id from profiles where full_name='Chú Tư'");
const wid = sql("select id from profiles where full_name='Anh Bảy'");
sql(`update profiles set is_admin=true, is_banned=false where id='${fid}'`);
sql(`update profiles set is_banned=false, lat=10.031, lng=105.781 where id='${wid}'`); // tin thử ở gần đây
let sid = sql(`select id from auth.users where phone='84922222222'`);
if (!sid) sid = sql(`insert into auth.users (id, phone, aud, role) values (gen_random_uuid(), '84922222222', 'authenticated', 'authenticated') returning id`);
sql(`insert into profiles (id, phone) values ('${sid}', '84922222222') on conflict (id) do nothing`);
sql(`update profiles set role='farmer', full_name='Ông Lừa', commune='Tân Phú', is_banned=false where id='${sid}'`);
sql(`delete from reports`);
sql(`delete from jobs where note like 'test-%'`);
const SJ = sql(`insert into jobs (owner_id, job_type, work_date, commune, lat, lng, wage_note, note) values ('${sid}','hai_trai',current_date+2,'Tân Phú',10.03,105.78,'900k/ngày','test-scam: chuyển cọc 200k giữ chỗ') returning id`);

// 1. Người làm báo cáo tin
const w = await session("0987654321"); cur = w;
// Báo cáo nằm ở trang chi tiết tin: chạm card để mở
await w.locator("article").filter({ hasText: "test-scam" }).locator("a[href^='/viec/']").first().click();
await w.waitForURL(/\/viec\//);
const card = w.locator("main");
await card.getByText("Báo tin xấu").click();
await card.getByRole("button", { name: "Gửi cho ban quản trị" }).click();
ok("Bắt chọn lý do", await seen(card.getByText("Bạn chọn 1 lý do giúp mình nhé.")));
await card.getByText("Lừa đảo, đòi tiền cọc").click();
await card.locator("textarea[name=reason]").fill("Bắt chuyển cọc trước");
await w.screenshot({ path: SHOT + "42-bao-cao.png", fullPage: true });
await card.getByRole("button", { name: "Gửi cho ban quản trị" }).click();
ok("Gửi báo cáo", await seen(card.getByText(/Đã gửi rồi/)));
await w.reload();
await card.getByText("Báo tin xấu").click();
await card.getByText("Tin rác, quảng cáo").click();
await card.getByRole("button", { name: "Gửi cho ban quản trị" }).click();
ok("Không báo trùng", await seen(card.getByText(/Bạn đã báo rồi/)));
ok("1 báo cáo trong DB", sql(`select count(*) from reports where job_id='${SJ}'`) === "1");
await w.goto(BASE + "/quan-tri");
await w.waitForURL(/trang-chu/);
ok("Người thường không vào được quản trị", true);
const asUser = (uid, q) => execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString();
ok("Người thường không khoá được ai", asUser(wid, `select admin_ban('${sid}', true)`).includes("not_admin"));
ok("Người thường không xem số liệu", asUser(wid, `select admin_stats(30) is null`).trim() === "t");

// 2. Chủ ruộng báo cáo 1 người làm
const f = await session("0912345678"); cur = f;
await f.goto(BASE + "/nguoi-lam");
const chi = f.locator("article").filter({ hasText: "Chị Năm" });
await chi.getByText("Báo tin xấu").click();
await chi.getByText("Nhận việc rồi bỏ ngang").click();
await chi.getByRole("button", { name: "Gửi cho ban quản trị" }).click();
ok("Báo cáo người làm", await seen(chi.getByText(/Đã gửi rồi/)));

// 3. Quản trị (lối vào nằm trong Hồ sơ)
await f.goto(BASE + "/ho-so");
ok("Lối vào quản trị", await seen(f.locator("a:visible", { hasText: "Trang quản trị" })));
await f.goto(BASE + "/quan-tri");
ok("Số liệu pilot", await seen(f.getByText("Chỉ số chính: tin tìm được người")));
ok("Báo cáo chờ xử lý (2)", await seen(f.getByText("Báo cáo chờ xử lý (2)")));
const rep = f.locator("article").filter({ hasText: "test-scam" });
ok("Thấy lý do + ghi chú", await seen(rep.getByText("Bắt chuyển cọc trước")));
await f.screenshot({ path: SHOT + "43-quan-tri.png", fullPage: true });
await rep.getByRole("button", { name: "Khoá Ông Lừa" }).click();
await f.waitForTimeout(1200);
ok("Khoá tài khoản", sql(`select is_banned from profiles where id='${sid}'`) === "t");
ok("Tin của người bị khoá bị ẩn", sql(`select status from jobs where id='${SJ}'`) === "hidden");
ok("Báo cáo đã xử lý", sql(`select resolution from reports where job_id='${SJ}'`) === "banned");
ok("Danh sách khoá", await seen(f.getByText("Đang khoá (1)")));
const chiRep = f.locator("article").filter({ hasText: "Nhận việc rồi bỏ ngang" });
await chiRep.getByRole("button", { name: /Bỏ qua/ }).click();
await f.waitForTimeout(1000);
ok("Bỏ qua báo cáo", await seen(f.getByText("Không có báo cáo nào. ")));
ok("Người bị khoá không đăng tin được", /row-level/.test(asUser(sid, `insert into jobs (owner_id, job_type, work_date, commune) values ('${sid}','hai_rau',current_date+1,'Tân Phú')`)));

// 4. Người làm không còn thấy tin lừa đảo
cur = w;
await w.goto(BASE + "/trang-chu");
await w.waitForTimeout(800);
ok("Tin bị ẩn khỏi danh sách việc", (await w.locator("article").filter({ hasText: "test-scam" }).count()) === 0);

// 5. Tài khoản bị khoá đăng nhập
sql(`update profiles set is_banned=true where id='${wid}'`);
await w.goto(BASE + "/trang-chu");
ok("Bị khoá thì thấy trang khoá", await w.waitForURL(/bi-khoa/, { timeout: 8000 }).then(() => true).catch(() => false));
await w.screenshot({ path: SHOT + "44-bi-khoa.png" });
cur = f;
await f.reload();
await f.locator("div").filter({ hasText: /^Anh Bảy/ }).getByRole("button", { name: "Mở khoá" }).first().click();
await f.waitForTimeout(1000);
ok("Mở khoá", sql(`select is_banned from profiles where id='${wid}'`) === "f");
ok("Không lỗi JS", errs.length === 0, errs.join("|"));
console.log(R.join("\n")); console.log(R.filter((x) => x.startsWith("PASS")).length + "/" + R.length);
await b.close();
