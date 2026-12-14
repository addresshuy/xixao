import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim().split("\n")[0];
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l, t = 8000) => l.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"] }); c.setDefaultTimeout(10000);
  await c.route(/api\.open-meteo\.com/, (r) => r.abort());
  const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill(phone);
  await p.locator("input[name=agree]:visible").check(); await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/trang-chu/);
  await p.goto(BASE + "/cua-toi"); // phần riêng: ruộng / việc của tôi
  return p;
}
let cur;
process.on("uncaughtException", async (e) => { console.log(R.join("\n")); console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url()); await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true }); process.exit(1); });

const fid = sql("select id from profiles where full_name='Chú Tư'");
const wid = sql("select id from profiles where full_name='Anh Bảy'");
const nid = sql("select id from profiles where full_name='Chị Năm'");
sql(`delete from jobs where owner_id='${fid}' and note like 'test-%'`);
sql(`delete from applications where worker_id in ('${wid}','${nid}')`);
sql(`delete from ratings where to_id in ('${wid}','${nid}')`);
sql(`update profiles set mood=null where id='${wid}'`);
const J1 = sql(`insert into jobs (owner_id, job_type, work_date, workers_needed, commune, lat, lng, note) values ('${fid}','hai_rau',current_date+1,2,'Tân Phú',10.03,105.78,'test-apply 1') returning id`);
const J2 = sql(`insert into jobs (owner_id, job_type, work_date, workers_needed, commune, lat, lng, note) values ('${fid}','gat_lua',current_date+1,1,'Tân Phú',10.03,105.78,'test-apply 2') returning id`);
const card = (p, txt) => p.locator("article").filter({ hasText: txt });

// 1. Người làm bấm nhận
const w = await session("0987654321"); cur = w;
ok("Nút nhận việc", await seen(card(w, "test-apply 1").getByRole("button", { name: "🙋 Nhận việc" })));
await card(w, "test-apply 1").getByRole("button", { name: "🙋 Nhận việc" }).click();
ok("Đã nhận, chờ chọn", await seen(card(w, "test-apply 1").getByText("Đã nhận · đang chờ chủ ruộng chọn")));
ok("Lối vào Việc tôi nhận", await seen(w.getByRole("link", { name: /1 việc đang chờ chủ ruộng chọn/ })));
await w.screenshot({ path: SHOT + "37-nhan-viec.png", fullPage: true });

// 2. Chị Năm chỉ gọi điện
sql(`insert into contacts (job_id, from_id, to_id, channel) values ('${J1}','${nid}','${fid}','call')`);

// 3. Chủ ruộng chọn
const f = await session("0912345678"); cur = f;
ok("Huy hiệu người chờ chọn", await seen(f.getByText("1 người", { exact: true })));
await f.goto(BASE + "/viec-cua-toi");
const j1 = card(f, "test-apply 1").first();
ok("Thấy người bấm nhận", await seen(j1.locator('article[aria-label="Anh Bảy"]').getByText("🙋 Đã bấm nhận")));
ok("Thấy người chỉ gọi", await seen(j1.locator('article[aria-label="Chị Năm"]').getByText(/📞 Đã gọi bạn lúc/)));
await f.screenshot({ path: SHOT + "38-ai-muon-lam.png", fullPage: true });
await j1.locator('article[aria-label="Anh Bảy"]').getByRole("button", { name: "✅ Chọn người này" }).click();
ok("Đã chọn 1/2", await seen(card(f, "test-apply 1").first().getByText("Đã chọn 1/2")));
ok("Tin vẫn mở", sql(`select status from jobs where id='${J1}'`) === "open");
await card(f, "test-apply 1").first().locator('article[aria-label="Chị Năm"]').getByRole("button", { name: "✅ Chọn người này" }).click();
await f.waitForTimeout(1000);
ok("Đủ người tự đóng tin", sql(`select status from jobs where id='${J1}'`) === "filled");
ok("Người gọi thành ứng viên", sql(`select via||status from applications where job_id='${J1}' and worker_id='${nid}'`) === "callchosen");

// 4. Người làm thấy được chọn + nhắc trùng lịch
cur = w;
await w.goto(BASE + "/cua-toi");
ok("Báo được chọn ở trang chủ", await seen(w.getByRole("link", { name: /Bạn được chọn cho 1 việc/ })));
ok("Nhắc trùng lịch", await seen(card(w, "test-apply 2").getByText(/đã được\s*Chú Tư\s*chọn rồi/)));
await w.screenshot({ path: SHOT + "39-trung-lich.png", fullPage: true });
await w.goto(BASE + "/viec-toi-nhan");
ok("Việc tôi nhận: được chọn", await seen(w.getByText("🎉 Bạn được chọn! Nhớ tới đúng giờ nhé")));
await w.screenshot({ path: SHOT + "40-viec-toi-nhan.png", fullPage: true });

// 5. Giới hạn 5 việc đang chờ
for (let i = 0; i < 5; i++) {
  const j = sql(`insert into jobs (owner_id, job_type, work_date, commune, note) values ('${fid}','hai_rau',current_date+3,'Tân Phú','test-limit ${i}') returning id`);
  sql(`insert into applications (job_id, worker_id) values ('${j}','${wid}')`);
}
await w.goto(BASE + "/cua-toi");
await card(w, "test-apply 2").getByRole("button", { name: /Vẫn nhận/ }).click();
ok("Giới hạn 5 việc chờ", await seen(card(w, "test-apply 2").getByText("Bạn đang chờ 5 việc rồi")));
sql(`delete from jobs where note like 'test-limit%'`);

// 6. Rút khi đã được chọn → tin mở lại
await w.goto(BASE + "/viec-toi-nhan");
await w.getByRole("button", { name: /Không đi được nữa/ }).click();
await w.waitForTimeout(1000);
ok("Rút → tin mở lại", sql(`select status from jobs where id='${J1}'`) === "open");
ok("Hiện đã rút", await seen(w.getByText("Bạn đã rút khỏi việc này")));

// 7. Không tới + chấm sao + độ tin cậy
const J3 = sql(`insert into jobs (owner_id, job_type, work_date, commune, note, status) values ('${fid}','hai_rau',current_date,'Tân Phú','test-apply 3','filled') returning id`);
const J4 = sql(`insert into jobs (owner_id, job_type, work_date, commune, note, status) values ('${fid}','hai_rau',current_date-2,'Tân Phú','test-apply 4','filled') returning id`);
sql(`insert into applications (job_id, worker_id, status) values ('${J3}','${wid}','chosen'),('${J4}','${wid}','chosen')`);
sql(`update jobs set status='done' where id='${J4}'`);
ok("Làm xong tính đúng hẹn", sql(`select kept_count||'/'||no_show_count from profiles where id='${wid}'`) === "1/0");
cur = f;
await f.goto(BASE + "/viec-cua-toi");
const j3 = card(f, "test-apply 3").first();
await j3.getByRole("group", { name: "Chấm sao cho Anh Bảy" }).getByRole("button", { name: "2 sao" }).click();
await f.waitForTimeout(800);
ok("Chấm sao người được chọn", sql(`select rating_avg||'/'||rating_count from profiles where id='${wid}'`) === "2.0/1");
await card(f, "test-apply 3").first().getByRole("button", { name: "❌ Không tới" }).click();
await f.waitForTimeout(800);
ok("Báo không tới", sql(`select kept_count||'/'||no_show_count from profiles where id='${wid}'`) === "1/1");
await f.screenshot({ path: SHOT + "41-khong-toi.png", fullPage: true });
await f.goto(BASE + "/nguoi-lam");
ok("Hồ sơ hiện đúng hẹn", await seen(f.locator("article").filter({ hasText: "Anh Bảy" }).getByText("Đi đúng hẹn 1/2 lần")));

// 8. RLS
const asUser = (uid, q) => execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString();
ok("Không tự ghi bảng nhận việc", /permission denied|row-level/.test(asUser(wid, `insert into applications (job_id, worker_id, status) values ('${J2}','${wid}','chosen')`)));
ok("Không chấm người không được chọn", /row-level/.test(asUser(fid, `insert into ratings (job_id, from_id, to_id, stars) values ('${J3}','${fid}','${nid}',1)`)));
ok("Người khác không chọn hộ", asUser(wid, `select decide_application('${J2}','${nid}','chosen')`).includes("not_owner"));
ok("Không báo không tới trước ngày làm", asUser(fid, `select decide_application('${J1}','${nid}','no_show')`).includes("too_early"));
ok("Không lỗi JS", errs.length === 0, errs.join("|"));
console.log(R.join("\n")); console.log(R.filter((x) => x.startsWith("PASS")).length + "/" + R.length);
await b.close();
