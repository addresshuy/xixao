// Lịch làm: ba nút ngày mai / mốt / bữa kia có ngày âm, ngày trống gợi ý việc đang cần (CẦN GẤP), ghi việc ngoài app,
// cả tháng, việc đã làm + đã nhận tiền, nhắc 6 giờ tối (cần CRON_SECRET); Sổ thu chi của chủ ruộng theo từng nông sản.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim().split("\n")[0];
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l, t = 8000) => l.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const day = (n) => new Date(Date.now() + 7 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const errs = [];
const F = sql("select id from profiles where phone='84912345678'"), W = sql("select id from profiles where phone='84987654321'");
const clean = () => {
  sql("delete from jobs where note like 'test-lich%'");
  sql(`delete from own_jobs where owner_id='${W}'`);
  sql(`delete from notifications where user_id='${W}' and kind='work_tomorrow'`);
  sql(`delete from money_entries where owner_id='${F}' and note like 'test-lich%'`);
};
clean();
sql(`delete from applications where worker_id='${W}'`);
const saved = sql(`select format('update profiles set lat=%L, lng=%L where id=%L', lat, lng, id) from profiles where id='${W}'`);
sql(`update profiles set lat=10.031, lng=105.781 where id='${W}'`);
const job = (d, note, extra = "") => sql(`insert into jobs (owner_id, job_type, work_date, workers_needed, commune, lat, lng, note, wage_amount, wage_unit) values ('${F}','hai_rau','${d}',2,'Tân Phú',10.03,105.78,'${note}',250000,'ngay') returning id ${extra}`);
const J1 = job(day(1), "test-lich mai"), J2 = job(day(2), "test-lich mot");

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
let p;
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"] }); c.setDefaultTimeout(10000);
  // Chrome không đầu treo hộp thoại "mở ứng dụng gọi": chặn việc mở trình gọi, nút Gọi vẫn chạy như thường
  await c.addInitScript(() => addEventListener("click", (e) => e.target.closest?.("a[href^='tel:'], a[href*='zalo.me']") && e.preventDefault()));
  await c.route(/api\.open-meteo\.com/, (r) => r.abort());
  const q = await c.newPage(); q.on("pageerror", (e) => errs.push(e.message));
  await q.goto(BASE + "/dang-nhap");
  await q.locator("#phone:visible").fill(phone);
  await q.locator("input[name=agree]:visible").check(); await q.getByRole("button", { name: "Gửi mã" }).click();
  await q.locator("#otp:visible").fill("123456");
  await q.getByRole("button", { name: "Xác nhận" }).click();
  await q.waitForURL(/trang-chu/);
  return q;
}
try {
  // 1. Ngày trống: gợi ý việc đang cần, ghi rõ là việc của người khác
  p = await session("0987654321");
  await p.goto(BASE + "/lich-lam");
  const days = p.getByTestId("day-buttons").locator("a");
  await days.first().waitFor();
  const t = await days.allInnerTexts();
  ok("Ba nút ngày", t.length === 3 && /Ngày mai/.test(t[0]) && /Ngày mốt/.test(t[1]) && /Bữa kia/.test(t[2]));
  ok("Có ngày dương và ngày âm", t.every((x, i) => x.includes(day(i + 1).slice(8) + "/" + day(i + 1).slice(5, 7)) && /\d+\/\d+ âm/.test(x)), t[0].replace(/\n/g, " "));
  ok("Ngày trống ghi rõ", await seen(p.getByTestId("empty-day").getByText("Ngày mai bạn chưa có việc")));
  const sug = p.getByTestId("suggestions").locator("article").filter({ hasText: "test-lich mai" });
  ok("Gợi ý việc đang cần, nhãn CẦN GẤP", (await seen(sug.getByText("CẦN GẤP"))) && (await seen(sug.getByText("Còn thiếu 2 người"))));
  await p.screenshot({ path: SHOT + "80-lich-trong.png", fullPage: true });

  // 2. Gọi, chưa chốt; rồi hẹn
  await sug.getByRole("link", { name: "Gọi", exact: true }).click();
  await p.getByTestId("ask-booked").getByRole("button", { name: "Chưa chốt" }).click();
  await p.goto(BASE + "/lich-lam");
  const wc = p.getByTestId("work-card");
  ok("Việc đã gọi hiện trong ngày", (await seen(wc)) && (await wc.first().getAttribute("data-state")) === "open");
  await wc.first().getByRole("button", { name: "Đã hẹn làm" }).click();
  await p.locator("[data-testid=work-card][data-state=booked]").waitFor();
  ok("Chốt hẹn", sql(`select worker_booked_at is not null from applications where job_id='${J1}' and worker_id='${W}'`) === "t");

  // 3. Chuyển ngày, ghi việc ngoài app
  await days.nth(2).click();
  await p.waitForURL(/ngay=/);
  ok("Bấm Bữa kia: ngày trống", await seen(p.getByTestId("empty-day").getByText("Bữa kia bạn chưa có việc")));
  await p.getByRole("link", { name: "Ghi việc hẹn ngoài app" }).click();
  await p.waitForURL(/lich-lam\/ghi/);
  await p.locator("input[name=title]:visible").fill("Gặt lúa");
  await p.locator("input[name=who]:visible").fill("Chú Tám");
  await p.locator("input[name=amount]:visible").fill("300");
  await p.getByRole("button", { name: "Ghi vào lịch" }).click();
  await p.waitForURL(/\/lich-lam\?ngay=/);
  ok("Việc ngoài app vào đúng ngày", (await seen(p.getByTestId("work-card").getByText("Làm cho Chú Tám"))) && sql(`select work_date||'|'||amount from own_jobs where owner_id='${W}'`) === day(3) + "|300000", sql(`select work_date||'|'||amount from own_jobs where owner_id='${W}'`));

  // 4. Những người đã gọi, cả tháng
  await p.goto(BASE + "/lich-lam/da-goi");
  ok("Danh sách đã gọi", await seen(p.getByTestId("called-card").filter({ hasText: "Chú Tư" }).getByText("Đã hẹn làm")));
  await p.goto(BASE + "/lich-lam/thang");
  ok("Lịch tháng có ngày âm", (await seen(p.getByTestId("month"))) && (await p.getByTestId("month").locator("a").count()) >= 28);

  // 5. Việc đã làm, đã nhận tiền (ghi thẳng dữ liệu hôm qua)
  const JD = job(day(-1), "test-lich xong");
  sql(`update jobs set status='done' where id='${JD}'`);
  sql(`insert into applications (job_id, worker_id, status) values ('${JD}','${W}','chosen')`);
  await p.goto(BASE + "/lich-lam/da-lam");
  const done = p.getByTestId("done-card").filter({ hasText: "Chú Tư" }).first();
  ok("Việc đã làm ghi chưa trả tiền", await seen(done.getByText("Chưa trả tiền")));
  await done.getByRole("button", { name: "Đã nhận tiền" }).click();
  await p.waitForTimeout(1200);
  ok("Ghi đã nhận tiền", sql(`select paid_at is not null from applications where job_id='${JD}' and worker_id='${W}'`) === "t");

  // 6. Nhắc 6 giờ tối
  const cron = () => fetch(BASE + "/api/cron/chieu", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  ok("Cron cần mật khẩu", (await fetch(BASE + "/api/cron/chieu")).status === 401);
  ok("Cron chạy", (await cron()).status === 200);
  await cron();
  const n = sql(`select count(*)||'|'||max(title)||'|'||max(body) from notifications where user_id='${W}' and kind='work_tomorrow'`);
  ok("Nhắc việc ngày mai đúng một lần", n.startsWith("1|") && n.includes("Mai bạn làm cho Chú Tư") && n.includes("âm"), n);
  await p.context().close();

  // 7. Sổ thu chi của chủ ruộng theo nông sản
  sql(`insert into money_entries (owner_id, dir, kind, amount, spent_on, note, crop) values ('${F}','chi','khac',120000,'${day(0)}','test-lich xoai','xoai')`);
  p = await session("0912345678");
  await p.goto(BASE + "/thu-chi");
  ok("Có hàng cho từng nông sản và Khoản chung", (await seen(p.getByTestId("crop-row").filter({ hasText: "Xoài" }))) && (await seen(p.getByTestId("crop-row").filter({ hasText: "Khoản chung" }))));
  await p.getByTestId("crop-row").filter({ hasText: "Xoài" }).locator("a").click();
  await p.waitForURL(/thu-chi\/xoai/);
  ok("Mở ra thu chi riêng của xoài", await seen(p.getByTestId("money-line").filter({ hasText: "test-lich xoai" })));
  await p.screenshot({ path: SHOT + "81-thu-chi-xoai.png", fullPage: true });

  // 8. Quyền riêng tư
  const asUser = (uid, q) => execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString().trim();
  ok("Người khác không xem được việc ngoài app", asUser(F, "select count(*) from own_jobs") === "0");
  ok("Không ghi hộ người khác", /row-level|permission/.test(asUser(F, `insert into own_jobs (owner_id, work_date, title) values ('${W}','${day(1)}','x')`)));
  ok("Người lạ không ghi đã nhận tiền giùm", asUser(F, `select mark_job_paid('${JD}', false)`) !== "" && sql(`select paid_at is not null from applications where job_id='${JD}' and worker_id='${W}'`) === "t");
  ok("Không lỗi JS", errs.length === 0, errs.join("|"));
} catch (e) {
  ok("Lỗi", false, e.message.split("\n").slice(0, 4).join(" ") + " " + p?.url());
  await p?.screenshot({ path: "/tmp/lich-fail.png", fullPage: true });
}
await b.close();
clean();
sql(saved);
console.log(R.join("\n")); console.log(R.filter((x) => x.startsWith("PASS")).length + "/" + R.length);
process.exit(R.some((x) => x.startsWith("FAIL")) ? 1 : 0);
