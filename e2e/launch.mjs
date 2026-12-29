// Deploy v1 tuần 2: điều khoản, xoá tài khoản, SMS hook (eSMS giả), việc hằng ngày, trang mất mạng, ghi lỗi.
// Cần .env.local có CRON_SECRET, SEND_SMS_HOOK_SECRET, ESMS_* với ESMS_BASE_URL=http://127.0.0.1:9555 (xem e2e/README.md).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
import { createHmac } from "node:crypto";
import http from "node:http";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const HOOK_SECRET = process.env.SEND_SMS_HOOK_SECRET ?? "v1,whsec_dGVzdC1zbXMtaG9vay1zZWNyZXQtMzItYnl0ZXMhIQ==";
const CRON = process.env.CRON_SECRET ?? "test-cron-secret";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);

// eSMS giả: ghi lại các tin được gửi
const sms = [];
const esms = http
  .createServer((req, res) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      sms.push({ path: req.url, body: JSON.parse(b || "{}") });
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ CodeResult: "100", SMSID: "test" }));
    });
  })
  .listen(9555);

// 1. SMS hook: chữ ký Standard Webhooks
const sign = (id, ts, body, secret = HOOK_SECRET) => {
  const key = Buffer.from(secret.replace(/^v1,whsec_/, ""), "base64");
  return "v1," + createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64");
};
const hook = async (body, { bad = false, old = false } = {}) => {
  const id = "msg_" + Math.random().toString(36).slice(2);
  const ts = String(Math.floor(Date.now() / 1000) - (old ? 600 : 0));
  const sig = bad ? sign(id, ts, body, "v1,whsec_" + Buffer.from("sai-khoa-sai-khoa-sai-khoa-12345").toString("base64")) : sign(id, ts, body);
  return fetch(BASE + "/api/sms-hook", { method: "POST", headers: { "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": sig, "content-type": "application/json" }, body });
};
const payload = JSON.stringify({ user: { id: "u1", phone: "84912345678" }, sms: { otp: "482913" } });
let r = await hook(payload);
ok("SMS hook gửi được", r.status === 200, String(r.status));
const last = sms.at(-1)?.body ?? {};
ok("Gửi đúng số, đúng mã, brandname", last.Phone === "0912345678" && last.Content?.includes("482913") && last.Brandname === "XIXAO" && last.SmsType === "2", JSON.stringify(last));
ok("Tin không dấu (không tốn gấp đôi)", last.IsUnicode === "0" && !/[^\x00-\x7F]/.test(last.Content ?? ""));
r = await hook(payload, { bad: true });
ok("Chữ ký sai bị chặn", r.status === 401 && sms.length === 1, String(r.status));
r = await hook(payload, { old: true });
ok("Yêu cầu cũ quá 5 phút bị chặn", r.status === 401);

// 2. Việc hằng ngày
r = await fetch(BASE + "/api/cron/hang-ngay");
ok("Cron không có khoá bị chặn", r.status === 401);
const fid = sql("select id from profiles where phone='84912345678'");
const wid = sql("select id from profiles where phone='84987654321'");
sql("delete from jobs where note like 'test-launch%'");
sql("delete from notifications where kind in ('task_reminder','rate_reminder')");
const J1 = sql(`insert into jobs (owner_id, job_type, work_date, commune, status, note) values ('${fid}','gat_lua',current_date-2,'Tân Phú','filled','test-launch done') returning id`);
sql(`insert into applications (job_id, worker_id, status) values ('${J1}','${wid}','chosen')`);
const J2 = sql(`insert into jobs (owner_id, job_type, work_date, commune, status, note) values ('${fid}','hai_rau',current_date-1,'Tân Phú','open','test-launch expired') returning id`);
// Thửa rau muống gieo 6 ngày trước: "Tưới, bón phân lần 1" (ngày 7) rơi vào ngày mai
sql("delete from plots where name='test-launch rau'");
sql(`insert into plots (owner_id, name, crop, start_date, harvest_date) values ('${fid}','test-launch rau','rau_muong',current_date-6,current_date+22)`);
sql(`update plots set done_tasks='{}' where owner_id='${fid}'`);
r = await fetch(BASE + "/api/cron/hang-ngay", { headers: { authorization: `Bearer ${CRON}` } });
const out = await r.json();
ok("Cron chạy", r.status === 200, JSON.stringify(out));
ok("Tin đủ người qua ngày -> Đã xong", sql(`select status from jobs where id='${J1}'`) === "done");
ok("Tin chưa có người qua ngày -> Đã qua ngày", sql(`select status from jobs where id='${J2}'`) === "expired");
ok("Nhắc chủ ruộng chấm sao", sql(`select count(*) from notifications where kind='rate_reminder' and job_id='${J1}'`) === "1");
ok("Nhắc việc mùa vụ cho chủ ruộng", Number(out.reminders ?? 0) >= 1, String(out.reminders));
const remindText = sql(`select title || ' | ' || body from notifications where kind='task_reminder' and user_id='${fid}'`);
ok("Nội dung nhắc có việc ngày mai", remindText.includes("Tưới, bón phân lần 1") && remindText.includes("test-launch rau"), remindText);
const remind1 = sql(`select count(*) from notifications where kind='task_reminder' and user_id='${fid}'`);
r = await fetch(BASE + "/api/cron/hang-ngay", { headers: { authorization: `Bearer ${CRON}` } });
ok("Chạy lại không nhắc trùng", sql(`select count(*) from notifications where kind in ('task_reminder','rate_reminder') and user_id='${fid}'`) === String(Number(remind1) + 1), "");

// 3. Giao diện: điều khoản, đồng ý, trang mất mạng, xoá tài khoản
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const c = await b.newContext({ ...devices["Pixel 7"] });
c.setDefaultTimeout(10000);
const p = await c.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
await p.goto(BASE + "/chinh-sach");
ok("Chính sách xem được khi chưa đăng nhập", await seen(p.getByRole("heading", { name: "Chính sách quyền riêng tư" })));
await p.goto(BASE + "/dieu-khoan");
ok("Điều khoản xem được khi chưa đăng nhập", await seen(p.getByRole("heading", { name: "Điều khoản sử dụng" })));
r = await fetch(BASE + "/offline.html");
ok("Trang mất mạng", r.status === 200 && (await r.text()).includes("Mất mạng rồi"));

// Tài khoản thử để xoá
sql("delete from auth.users where phone='84900000001'");
await p.goto(BASE + "/dang-nhap");
await p.locator("#phone:visible").fill("0900000001");
await p.getByRole("button", { name: "Gửi mã" }).click();
ok("Phải đồng ý điều khoản", await seen(p.getByText("đánh dấu đồng ý điều khoản")));
await p.locator("input[name=agree]:visible").check();
await p.getByRole("button", { name: "Gửi mã" }).click();
await p.locator("#otp:visible").fill("123456");
await p.getByRole("button", { name: "Xác nhận" }).click();
await p.waitForURL(/chon-vai-tro/);
ok("Lưu thời điểm đồng ý", sql("select terms_version is not null and terms_accepted_at is not null from profiles where phone='84900000001'") === "t");
await p.getByRole("button", { name: /^Người làm thuê/ }).click();
await p.waitForURL("**/ho-so");
await p.locator("#full_name:visible").fill("Người Thử Xoá");
await p.locator("#commune:visible").fill("Tân Phú");
await p.getByText("Hái rau").first().click();
await p.getByRole("button", { name: "Lưu hồ sơ" }).click();
await p.waitForURL("**/trang-chu");
// Ghi lỗi app (trang lỗi gọi RPC này)
sql("delete from app_errors where path='/test-loi'");
const rpc = await fetch("http://127.0.0.1:54321/rest/v1/rpc/log_app_error", {
  method: "POST",
  headers: { apikey: "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH", "content-type": "application/json" },
  body: JSON.stringify({ p_path: "/test-loi", p_message: "lỗi thử", p_digest: null, p_ua: "test" }),
});
ok("Ghi lỗi app (khách cũng ghi được)", rpc.status === 204 || rpc.status === 200, String(rpc.status));
ok("Lỗi nằm trong bảng", sql("select count(*) from app_errors where path='/test-loi'") === "1");
const anonRead = await fetch("http://127.0.0.1:54321/rest/v1/app_errors?select=id", { headers: { apikey: "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH" } });
ok("Khách không đọc được lỗi", (await anonRead.json()).length === 0);

await p.goto(BASE + "/ho-so");
// Đơn có ảnh trả tiền: xoá tài khoản thì ảnh trong kho riêng cũng phải mất
const ME = sql("select id from profiles where phone='84900000001'");
const BUYER = sql("select id from profiles where phone='84900000002'");
const LOT = sql(`insert into produce_listings (owner_id, crop, crop_label, quantity_kg, ready_from, commune) values ('${ME}', 'lua', 'Lúa', 100, current_date, 'Tân Phú') returning id`);
const DEAL = sql(`insert into produce_offers (listing_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, status) values ('${LOT}', '${BUYER}', '${ME}', '${BUYER}', '${ME}', 8000, 100, current_date, 'accepted') returning id`);
const KEY = process.env.SUPABASE_SECRET_KEY;
await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/receipts/${DEAL}/a.jpg`, { method: "POST", headers: { apikey: KEY, authorization: `Bearer ${KEY}`, "content-type": "image/jpeg" }, body: "anh" });
sql(`insert into deal_payments (offer_id, amount, method, paid_on, photos) values ('${DEAL}', 5000, 'tien_mat', current_date, array['${DEAL}/a.jpg'])`);
const receipts = () => sql(`select count(*) from storage.objects where bucket_id='receipts' and name='${DEAL}/a.jpg'`);
ok("Ảnh trả tiền đã nằm trong kho", receipts() === "1");
await p.getByText("Xoá tài khoản").first().click();
await p.getByRole("button", { name: "Xoá vĩnh viễn" }).click();
ok("Phải gõ XOÁ", await seen(p.getByText("Gõ chữ XOÁ vào ô để xác nhận.")));
await p.locator("#confirm:visible").fill("xóa");
await p.getByRole("button", { name: "Xoá vĩnh viễn" }).click();
await p.waitForURL(BASE + "/");
ok("Xoá xong về trang đầu", true);
ok("Ảnh trả tiền bị xoá theo", receipts() === "0", receipts());
ok("Tài khoản và hồ sơ bị xoá", sql("select (select count(*) from auth.users where phone='84900000001') + (select count(*) from profiles where phone='84900000001')") === "0");

ok("Không lỗi JS", errs.length === 0, errs.join(" | "));
await b.close();
esms.close();
sql("delete from jobs where note like 'test-launch%'");
sql("delete from plots where name='test-launch rau'");
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
