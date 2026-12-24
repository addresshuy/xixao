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

// 1. Người làm bấm Gọi: bên thuê nhận được tên và số, app hỏi "Hẹn làm chưa?"
const w = await session("0987654321"); cur = w;
ok("Không còn nút nhận việc", (await seen(card(w, "test-apply 1"))) && (await w.getByRole("button", { name: /Nhận việc|Tôi muốn làm/ }).count()) === 0);
ok("Có nút Gọi và Zalo", (await card(w, "test-apply 1").getByRole("link", { name: "Gọi", exact: true }).getAttribute("href")) === "tel:+84912345678" && /zalo\.me/.test(await card(w, "test-apply 1").getByRole("link", { name: "Zalo" }).getAttribute("href")));
await card(w, "test-apply 1").getByRole("link", { name: "Gọi", exact: true }).click();
ok("Hỏi hẹn làm chưa", await seen(card(w, "test-apply 1").getByTestId("ask-booked").getByText("Chú Tư đã có tên và số của bạn")));
await w.screenshot({ path: SHOT + "37-goi-xong.png", fullPage: true });
await card(w, "test-apply 1").getByRole("button", { name: "Đã hẹn làm" }).click();
ok("Ghi vào lịch", await seen(card(w, "test-apply 1").getByText("Đã ghi vào lịch")));
ok("Lưu lượt gọi và đã hẹn", sql(`select status||(worker_booked_at is not null) from applications where job_id='${J1}' and worker_id='${wid}'`) === "pendingtrue");
ok("Báo bên thuê kèm số điện thoại", sql(`select title||body from notifications where user_id='${fid}' and job_id='${J1}' and dedupe like 'call:%'`).replace(/\D/g, "").includes("0987654321"), sql(`select title||' '||body from notifications where user_id='${fid}' and job_id='${J1}' and dedupe like 'call:%'`));

// 2. Tin cùng ngày nhắc đã hẹn chỗ khác
await w.goto(BASE + "/cua-toi");
ok("Nhắc ngày đó đã hẹn", await seen(card(w, "test-apply 2").getByTestId("clash").getByText("Chú Tư")));
await w.screenshot({ path: SHOT + "39-trung-lich.png", fullPage: true });
// Chị Năm chỉ gọi, từ trước khi app ghi danh sách
sql(`insert into contacts (job_id, from_id, to_id, channel) values ('${J1}','${nid}','${fid}','call')`);

// 3. Chủ ruộng xem ai đã gọi, ghi đã hẹn
const f = await session("0912345678"); cur = f;
ok("Của tôi: có người đã gọi", await seen(f.getByText(/đã gọi, chưa hẹn/)));
await f.goto(BASE + `/viec-cua-toi?tin=${J1}&goi=${wid}`);
const j1 = card(f, "test-apply 1").first();
const bay = j1.locator('article[aria-label="Anh Bảy"]'), nam = j1.locator('article[aria-label="Chị Năm"]');
ok("Người vừa gọi đứng đầu", (await seen(bay.getByText("Có người gọi bạn"))) && (await j1.locator("article[aria-label]").first().getAttribute("aria-label")) === "Anh Bảy");
ok("Thấy số điện thoại người gọi", (await bay.getByTestId("caller-phone").innerText()) === "0987 654 321");
ok("Thấy người này ghi đã hẹn", await seen(bay.getByText("Người này ghi là đã hẹn làm")));
ok("Thấy người gọi từ trước", await seen(nam.getByText(/Gọi lúc \d+ giờ/)));
await f.screenshot({ path: SHOT + "38-ai-da-goi.png", fullPage: true });
await bay.getByRole("button", { name: "Đã hẹn người này" }).click();
ok("Đã hẹn 1, còn cần 1", await seen(j1.getByText("Đã hẹn 1, còn cần 1 người")));
ok("Tin vẫn mở", sql(`select status from jobs where id='${J1}'`) === "open");
await nam.getByRole("button", { name: "Đã hẹn người này" }).click();
await f.waitForTimeout(1000);
ok("Đủ người tự đóng tin", sql(`select status from jobs where id='${J1}'`) === "filled");
ok("Người gọi thành ứng viên", sql(`select via||status from applications where job_id='${J1}' and worker_id='${nid}'`) === "callchosen");

// 4. Người làm báo không đi được: tin mở lại
cur = w;
await w.goto(BASE + "/lich-lam");
const wc = w.getByTestId("work-card").filter({ hasText: "Chú Tư" });
ok("Lịch ngày mai có việc đã hẹn", (await seen(wc)) && (await wc.first().getAttribute("data-state")) === "booked");
await w.screenshot({ path: SHOT + "40-lich-lam.png", fullPage: true });
await wc.first().getByText("Không đi được nữa").click();
await wc.first().getByRole("button", { name: "Báo tôi không đi được" }).click();
await w.waitForTimeout(1000);
ok("Báo không đi được: tin mở lại", sql(`select status from jobs where id='${J1}'`) === "open");
await f.goto(BASE + "/viec-cua-toi");
ok("Bên thuê thấy báo không đi được", await seen(card(f, "test-apply 1").first().getByText("Báo không đi được")));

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
await card(f, "test-apply 3").first().getByRole("button", { name: "Không tới" }).click();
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
ok("Không tự hẹn khi chưa gọi", asUser(wid, `select book_job('${J2}', true)`).includes("none"));
ok("Không gọi tin của chính mình", asUser(fid, `select call_job('${J2}', 'call')`).includes("bad"));
ok("Không lỗi JS", errs.length === 0, errs.join("|"));
console.log(R.join("\n")); console.log(R.filter((x) => x.startsWith("PASS")).length + "/" + R.length);
await b.close();
