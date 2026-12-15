// Việc chung của xóm: rủ bà con trong ấp (nạo vét kênh, bơm nước, đám tang...), tham gia / nhà góp,
// đám tang chỉ người trong ấp thấy, cả xã thấy việc khác, xong việc ghi công (trừ người không tới),
// bơm nước chia phí theo công, nhắc trước 1 ngày, hoãn báo người tham gia, giới hạn 5 việc / 24 giờ.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const CRON = process.env.CRON_SECRET ?? "test-cron-secret";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB}`, { input: q }).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];
const as = (uid, q) => sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${uid}","role":"authenticated"}', false); ${q}`).split("\n").pop();

const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const E = id("84900000001"); // người rủ (chủ ruộng, trong ấp)
const W = id("84987654321"); // cùng ấp
const F = id("84912345678"); // cùng xã, chưa chọn ấp (tạm)
const B = id("84900000002"); // xã khác
const H = sql(`select hamlet_id from profiles where id='${E}'`);
const commune = sql(`select commune from hamlets where id='${H}'`);
const saved = sql(`select coalesce(hamlet_id::text,'') || '|' || coalesce(commune,'') from profiles where id='${F}'`).split("|");
const clean = () =>
  sql(`delete from community_tasks where author_id in ('${E}','${W}','${F}');
       delete from notifications where kind='community';`);
clean();
sql(`update profiles set hamlet_id=null, commune='${commune}' where id='${F}'; update profiles set hamlet_id='${H}' where id in ('${E}','${W}');`);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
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
  await p.waitForURL(/trang-chu|chon-vai-tro|ho-so/);
  return p;
}
const vis = (p, s, o) => p.locator(`${s}:visible`, o);
const seen = (l) => l.waitFor().then(() => true, () => false);

try {
  // 1. Rủ nạo vét kênh
  const pe = await session("0900000001");
  await pe.goto(BASE + "/dang");
  ok("Nút ＋ có Việc chung của xóm", await seen(vis(pe, "a[href='/viec-chung/moi']")));
  await pe.goto(BASE + "/viec-chung/moi");
  await vis(pe, "[data-testid=community-kinds] button", { hasText: "Nạo vét kênh" }).click();
  ok("Gợi ý mang theo", (await vis(pe, "input[name=bring]").inputValue()).includes("Cuốc"));
  await vis(pe, "input[name=people]").fill("5");
  await vis(pe, "input[name=place]").fill("Đầu kênh Ba Lăng");
  await vis(pe, "button", { hasText: "Báo cho bà con trong ấp" }).click();
  await pe.waitForURL(/viec-chung\/[0-9a-f-]{36}\?moi=1/);
  const T = pe.url().split("/").pop().split("?")[0];
  ok("Lưu việc chung đúng ấp", sql(`select hamlet_id || '|' || kind || '|' || people_needed from community_tasks where id='${T}'`) === `${H}|nao_vet|5`);
  ok("Người cùng ấp được báo", sql(`select count(*) from notifications where user_id='${W}' and dedupe='ct:${T}'`) === "1");
  ok("Người ngoài ấp không được báo", sql(`select count(*) from notifications where user_id='${F}' and dedupe='ct:${T}'`) === "0");

  // 2. Đám tang chỉ trong ấp
  const D = JSON.parse(as(E, `select post_community_task('dam_tang', 'Đám ông Bảy cần phụ dựng rạp', null, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, '06:00', null, 10, null, null);`)).id;
  ok("Người cùng ấp thấy đám tang", as(W, `select count(*) from community_tasks where id='${D}';`) === "1");
  ok("Cùng xã khác ấp không thấy đám tang", as(F, `select count(*) from community_tasks where id='${D}';`) === "0");
  ok("Cùng xã thấy nạo vét kênh", as(F, `select count(*) from community_tasks where id='${T}';`) === "1");
  ok("Xã khác không thấy", as(B, `select count(*) from community_tasks;`) === "0");
  ok("Người ngoài không tham gia đám tang được", as(F, `select join_community_task('${D}', 'join', null, null);`) === "not_allowed");

  // 3. Chưa có ấp thì nhắc chọn ấp
  const pf = await session("0912345678");
  await pf.goto(BASE + "/viec-chung/moi");
  ok("Chưa chọn ấp thì nhắc", await seen(vis(pf, "[data-testid=need-hamlet]")));
  await pf.goto(BASE + "/viec-chung");
  ok("Cùng xã thấy ở mục các ấp khác", await seen(vis(pf, "[data-testid=tasks-commune] [data-testid=task-row]", { hasText: "Nạo vét kênh" })));

  // 4. Bà con tham gia, góp
  const pw = await session("0987654321");
  await pw.goto(BASE + "/trang-chu");
  const hc = await seen(vis(pw, "[data-testid=home-community] [data-testid=task-row]").first());
  ok("Trang chủ có việc chung sắp tới trong ấp", hc, hc ? "" : (await pw.locator("body").innerText()).slice(0, 300).replace(/\n/g, " "));
  await pw.goto(BASE + `/viec-chung/${T}`);
  ok("Có mang theo + chỗ", (await vis(pw, "body").innerText()).includes("Đầu kênh Ba Lăng"));
  await vis(pw, "button", { hasText: "Tôi tham gia" }).click();
  await vis(pw, "[role=status]", { hasText: "Đã ghi bạn tham gia" }).waitFor();
  ok("Ghi tham gia", sql(`select count(*) from community_task_members where task_id='${T}' and user_id='${W}' and role='join'`) === "1");
  ok("Người rủ được báo", sql(`select count(*) from notifications where user_id='${E}' and title like '%tham gia%'`) === "1");
  await vis(pw, "button", { hasText: "Nhà tôi góp" }).click();
  await vis(pw, "form[aria-label='Nhà tôi góp'] button").click();
  ok("Góp mà không ghi gì thì báo", await seen(vis(pw, "[role=alert]", { hasText: "ghi nhà mình góp gì" })));
  await vis(pw, "input[name=note]").fill("2 bao cát");
  await vis(pw, "form[aria-label='Nhà tôi góp'] button").click();
  await vis(pw, "[data-testid=task-gives]", { hasText: "2 bao cát" }).waitFor();
  ok("Phần góp hiện", true);
  ok("Đếm 1/5 người", (await vis(pw, "[data-testid=task-joins] h2").innerText()).includes("1/5"));
  await pf.goto(BASE + `/viec-chung/${T}`);
  await vis(pf, "button", { hasText: "Tôi tham gia" }).click();
  await vis(pf, "[role=status]").waitFor();
  ok("Cùng xã tham gia được", sql(`select count(*) from community_task_members where task_id='${T}' and role='join'`) === "2");

  // 5. Xong việc: ghi công, trừ người không tới
  await pe.goto(BASE + `/viec-chung/${T}`);
  const fin = vis(pe, "[data-testid=task-finish]");
  await fin.locator(`input[name=came][value='${F}']`).uncheck();
  await fin.getByRole("button", { name: "✅ Báo đã xong" }).click();
  await vis(pe, "[data-testid=task-status]", { hasText: "Đã xong" }).waitFor();
  ok("Người tới được ghi công", sql(`select credited from community_task_members where task_id='${T}' and user_id='${W}' and role='join'`) === "t");
  ok("Người không tới không ghi công", sql(`select credited from community_task_members where task_id='${T}' and user_id='${F}'`) === "f");
  ok("Người tới được cảm ơn", sql(`select count(*) from notifications where user_id='${W}' and dedupe='ctd:${T}'`) === "1");
  await pe.goto(BASE + `/nguoi/${W}`);
  ok("Hồ sơ: Đã góp sức 1 việc chung", (await vis(pe, "[data-testid=community-credit]").innerText()).includes("1 việc chung"));
  ok("Xong rồi không tham gia được", as(W, `select join_community_task('${T}', 'give', 'x', null);`) === "closed");
  ok("Người khác không báo xong được", as(W, `select finish_community_task('${D}', null);`) === "not_allowed");

  // 6. Lịch bơm nước chia phí theo công
  await pe.goto(BASE + "/viec-chung/moi");
  await vis(pe, "[data-testid=community-kinds] button", { hasText: "Lịch bơm nước" }).click();
  await vis(pe, "input[name=fee]").fill("3tr");
  await vis(pe, "button", { hasText: "Báo cho bà con trong ấp" }).click();
  await pe.waitForURL(/viec-chung\/[0-9a-f-]{36}\?moi=1/);
  const P = pe.url().split("/").pop().split("?")[0];
  ok("Lưu tiền bơm 3tr", sql(`select fee from community_tasks where id='${P}'`) === "3000000");
  await vis(pe, "input[aria-label='Số công ruộng']").fill("4");
  await vis(pe, "button", { hasText: "Nhà tôi bơm chung" }).click();
  await vis(pe, "[role=status]").waitFor();
  await pw.goto(BASE + `/viec-chung/${P}`);
  await vis(pw, "input[aria-label='Số công ruộng']").fill("2");
  await vis(pw, "button", { hasText: "Nhà tôi bơm chung" }).click();
  await vis(pw, "[role=status]").waitFor();
  const joins = await vis(pw, "[data-testid=task-joins]").innerText();
  ok("Chia phí: 4 công 2.000.000đ, 2 công 1.000.000đ", joins.includes("2.000.000đ") && joins.includes("1.000.000đ"), joins.replace(/\n/g, " "));

  // 7. Nhắc trước 1 ngày
  sql(`update community_tasks set work_date=(now() at time zone 'Asia/Ho_Chi_Minh')::date + 1 where id='${P}'`);
  const r = await fetch(BASE + "/api/cron/hang-ngay", { headers: { authorization: `Bearer ${CRON}` } });
  ok("Cron chạy", r.ok, String(r.status));
  ok("Nhắc người tham gia trước 1 ngày", sql(`select count(*) from notifications where user_id='${W}' and dedupe='ct-remind:${P}'`) === "1");
  ok("Nhắc cả người rủ", sql(`select count(*) from notifications where user_id='${E}' and dedupe='ct-remind:${P}'`) === "1");

  // 8. Hoãn
  await pe.goto(BASE + `/viec-chung/${P}`);
  await vis(pe, "button", { hasText: "Hoãn việc này" }).click();
  await vis(pe, "[data-testid=task-status]", { hasText: "Đã hoãn" }).waitFor();
  ok("Hoãn báo người tham gia", sql(`select count(*) from notifications where user_id='${W}' and dedupe='ctx:${P}'`) === "1");

  // 9. Giới hạn 5 việc / 24 giờ (đã rủ 3)
  for (let i = 0; i < 2; i++) as(E, `select post_community_task('khac', 'Việc ${i}', null, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 3, null, null, null, null, null);`);
  ok("Tối đa 5 việc / 24 giờ", as(E, `select post_community_task('khac', 'Việc 6', null, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 3, null, null, null, null, null) ->> 'error';`) === "too_many");
  ok("Ngày quá khứ bị chặn", as(W, `select post_community_task('khac', 'Cũ', null, (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1, null, null, null, null, null) ->> 'error';`) === "bad_date");
} catch (e) {
  ok("Lỗi bất ngờ", false, e.message.split("\n")[0]);
} finally {
  await b.close();
  clean();
  sql(`update profiles set hamlet_id=${saved[0] ? `'${saved[0]}'` : "null"}, commune='${saved[1]}' where id='${F}'`);
}
ok("Không lỗi JS", errs.length === 0, errs.slice(0, 2).join(" | "));
console.log(R.join("\n"));
const failed = R.filter((x) => x.startsWith("FAIL")).length;
console.log(`\n${R.length - failed}/${R.length} passed`);
process.exit(failed ? 1 : 0);
