import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim().split("\n")[0];
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l, t = 8000) => l.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const pushes = () => fs.readFileSync("/tmp/pushmock/log.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
const waitPush = async (path, n = 1) => { for (let i = 0; i < 40; i++) { if (pushes().filter((p) => p.path === path).length >= n) return true; await new Promise((r) => setTimeout(r, 250)); } return false; };
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"] }); c.setDefaultTimeout(10000);
  // Chrome không đầu treo hộp thoại "mở ứng dụng gọi": chặn việc mở trình gọi, nút Gọi vẫn chạy như thường
  await c.addInitScript(() => addEventListener("click", (e) => e.target.closest?.("a[href^='tel:'], a[href*='zalo.me']") && e.preventDefault()));
  await c.route(/api\.open-meteo\.com/, (r) => r.abort());
  const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill(phone);
  await p.locator("input[name=agree]:visible").check(); await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/trang-chu/);
  return p;
}
let cur;
process.on("uncaughtException", async (e) => { console.log(R.join("\n")); console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url()); await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true }); process.exit(1); });
const fakeSub = () => {
  const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
  return { p256dh: ecdh.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") };
};

const fid = sql("select id from profiles where full_name='Chú Tư'");
const wid = sql("select id from profiles where full_name='Anh Bảy'");
const nid = sql("select id from profiles where full_name='Chị Năm'");
sql(`delete from jobs where note like 'test-%'`);
sql(`delete from notifications`);
sql(`delete from push_subscriptions`);
sql(`update profiles set lat=10.03, lng=105.78, commune='Tân Phú' where id='${fid}'`);
sql(`update profiles set lat=10.031, lng=105.781, skills='{hai_rau,phun_thuoc}', notify_new_jobs=true, notify_radius_km=10 where id='${wid}'`);
sql(`update profiles set lat=10.5, lng=106.3, skills='{hai_rau}', notify_new_jobs=true, notify_radius_km=10, is_banned=false where id='${nid}'`); // xa ~ 70km
for (const [uid, path] of [[wid, "/w1"], [fid, "/f1"], [wid, "/dead1"]]) {
  const k = fakeSub();
  sql(`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ('${uid}', 'https://localhost:9443${path}', '${k.p256dh}', '${k.auth}')`);
}
fs.writeFileSync("/tmp/pushmock/log.jsonl", "");

// 1. Chủ ruộng đăng tin hái rau → người làm gần, đúng việc nhận thông báo
const f = await session("0912345678"); cur = f;
ok("Nhắc bật thông báo ở trang chủ", await seen(f.getByRole("button", { name: "Bật thông báo" })));
await f.goto(BASE + "/dang-viec");
await f.getByText("Hái rau").first().click();
await f.locator("#wage_amount:visible").fill("300");
await f.fill("textarea[name=note]", "test-notify hái rau muống");
await f.getByRole("button", { name: "Xem lại rồi đăng" }).click();
await f.getByRole("button", { name: "Đăng việc" }).click();
await f.waitForURL("**/viec-cua-toi?moi=1");
const J = sql(`select id from jobs where note like 'test-notify%'`);
ok("Thông báo việc mới cho người gần", sql(`select count(*) from notifications where user_id='${wid}' and kind='new_job' and job_id='${J}'`) === "1");
ok("Người ở xa không bị báo", sql(`select count(*) from notifications where user_id='${nid}' and job_id='${J}'`) === "0");
ok("Đẩy tới điện thoại người làm", await waitPush("/w1"));
const p1 = pushes().find((p) => p.path === "/w1");
ok("Gói tin mã hoá + VAPID", p1?.enc === "aes128gcm" && p1?.auth === "vapid " && p1?.bytes > 50, JSON.stringify(p1));
ok("Đăng ký hết hạn bị xoá", (await (async () => { for (let i = 0; i < 20; i++) { if (sql(`select count(*) from push_subscriptions where endpoint like '%dead1'`) === "0") return true; await new Promise((r) => setTimeout(r, 250)); } return false; })()));

// 2. Người làm thấy chuông, bấm nhận → chủ ruộng được báo
const w = await session("0987654321"); cur = w;
ok("Chuông có số chưa đọc", await seen(w.getByRole("link", { name: /Thông báo, 1 chưa đọc/ })));
await w.getByRole("link", { name: /Thông báo, 1 chưa đọc/ }).click();
await w.waitForURL("**/thong-bao");
ok("Trang thông báo", await seen(w.getByText(/Việc mới gần bạn: Hái rau ngày .* ở Tân Phú/)));
ok("Cài đặt bán kính", await seen(w.getByText("Báo khi có việc mới đúng việc tôi làm")));
await w.screenshot({ path: SHOT + "45-thong-bao.png", fullPage: true });
await w.getByText(/Việc mới gần bạn/).click();
await w.waitForURL(/\/viec\//); // mở thẳng trang chi tiết tin
ok("Chạm thông báo mở đúng trang + đã đọc", sql(`select count(*) from notifications where user_id='${wid}' and read_at is null`) === "0");
await w.locator("article").filter({ hasText: "test-notify" }).getByRole("link", { name: "Gọi", exact: true }).click();
await w.locator("article").filter({ hasText: "test-notify" }).getByRole("button", { name: "Chưa chốt" }).click();
ok("Chủ ruộng được báo có người gọi", sql(`select title from notifications where user_id='${fid}' and dedupe like 'call:%'`).includes("Anh Bảy"));
ok("Đẩy tới điện thoại chủ ruộng", await waitPush("/f1"));

// 3. Chủ ruộng chọn → người làm được báo; đủ người → người chờ khác được báo
sql(`insert into applications (job_id, worker_id) values ('${J}', '${nid}')`);
cur = f;
await f.goto(BASE + "/viec-cua-toi");
await f.locator('article[aria-label="Anh Bảy"]').first().getByRole("button", { name: "Đã hẹn người này" }).click();
await f.waitForTimeout(1200);
ok("Người làm được báo được chọn", sql(`select title from notifications where user_id='${wid}' and kind='chosen'`) === "🎉 Chú Tư hẹn bạn làm");
ok("Người chờ khác được báo đủ người", sql(`select count(*) from notifications where user_id='${nid}' and kind='filled'`) === "1");
ok("Đẩy 'được chọn' ưu tiên cao", await waitPush("/w1", 2) && pushes().filter((p) => p.path === "/w1")[1]?.urgency === "high");

// 4. Người làm rút → chủ ruộng được báo
cur = w;
await w.goto(BASE + `/lich-lam?ngay=${sql(`select work_date from jobs where id='${J}'`)}`);
await w.getByText("Không đi được nữa").first().click();
await w.getByRole("button", { name: "Báo tôi không đi được" }).first().click();
await w.waitForTimeout(1200);
ok("Chủ ruộng được báo người rút", sql(`select count(*) from notifications where user_id='${fid}' and kind='withdrawn'`) === "1");

// 5. Tắt báo việc mới
await w.goto(BASE + "/thong-bao");
await w.getByLabel("Báo khi có việc mới đúng việc tôi làm").uncheck();
await w.getByRole("button", { name: "Lưu cài đặt" }).click();
await w.waitForTimeout(800);
sql(`insert into jobs (owner_id, job_type, work_date, commune, lat, lng, note) values ('${fid}','hai_rau',current_date+2,'Tân Phú',10.03,105.78,'test-notify 2')`);
ok("Tắt thì không báo việc mới", sql(`select count(*) from notifications where user_id='${wid}' and kind='new_job'`) === "1");
sql(`update profiles set notify_new_jobs=true where id='${wid}'`);

// 6. Bảo mật
const asUser = (uid, q) => execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString();
ok("Không đọc thông báo người khác", asUser(wid, `select count(*) from notifications where user_id='${fid}'`).trim() === "0");
ok("Không xem đăng ký đẩy người khác", asUser(wid, `select count(*) from push_subscriptions where user_id='${fid}'`).trim() === "0");
ok("Không tự tạo thông báo", /permission denied|row-level/.test(asUser(wid, `insert into notifications (user_id, kind, title) values ('${fid}','x','spam')`)));
ok("Không gọi hàm notify", /permission denied/.test(asUser(wid, `select notify('${fid}','x','spam',null,'/',null)`)));
ok("Không lỗi JS", errs.length === 0, errs.join("|"));
console.log(R.join("\n")); console.log(R.filter((x) => x.startsWith("PASS")).length + "/" + R.length);
await b.close();
