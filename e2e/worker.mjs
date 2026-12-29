import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const sql = (q) => execSync(`psql -qAt postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "${q}"`).toString().trim();
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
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
  await p.waitForURL(/chon-vai-tro|ho-so|trang-chu/);
  return { c, p };
}
let cur;
process.on("uncaughtException", async (e) => { console.log(R.join("\n")); console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url()); await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true }); process.exit(1); });

// 1. Người lao động tạo hồ sơ có kinh nghiệm, sở trường
const W = await session("0987654321"); const w = W.p; cur = w;
if (w.url().includes("chon-vai-tro")) { await w.getByRole("button", { name: /^Người làm thuê/ }).click(); await w.waitForURL("**/ho-so"); }
else await w.goto(BASE + "/ho-so");
await w.locator("#full_name:visible").fill("Anh Bảy");
await w.locator("#commune:visible").fill("Tân Phú");
if (!(await w.locator("input[name=skills][value=hai_rau]").isChecked())) await w.getByText("Hái rau").click();
await w.locator("#experience_years:visible").fill("7");
for (const s of ["Lặt rau nhanh", "Chạy máy cày kỹ"]) if (!(await w.locator(`input[name=specialties][value="${s}"]`).isChecked())) await w.getByText(s, { exact: false }).first().click();
await w.locator("input[name=specialties_extra]:visible").fill("Ghép cây giỏi, lặt rau nhanh");
await w.screenshot({ path: SHOT + "32-ho-so-so-truong.png", fullPage: true });
await w.getByRole("button", { name: "Lưu hồ sơ" }).click();
await w.waitForURL("**/trang-chu");
await w.goto(BASE + "/cua-toi");
const spec = sql("select array_to_string(specialties,'|')||'#'||experience_years from profiles where full_name='Anh Bảy'");
ok("Lưu sở trường + kinh nghiệm (bỏ trùng)", spec === "Lặt rau nhanh|Chạy máy cày kỹ|Ghép cây giỏi#7", spec);
const wid = sql("select id from profiles where full_name='Anh Bảy'");
sql(`update profiles set mood=null, mood_at=null, lat=10.031, lng=105.781, rating_avg=null, rating_count=0 where id='${wid}'`);
sql(`delete from ratings where to_id='${wid}'`);
await w.reload();
ok("Bấm ảnh đại diện đổi trạng thái", await seen(w.locator('header button[aria-label="Trạng thái"]')));
ok("Nhắc báo đang rảnh", await seen(w.getByText("để báo đang rảnh")));
await w.locator('header button[aria-label="Trạng thái"]').click();
ok("Có câu hài hước", await seen(w.getByRole("dialog").getByRole("button", { name: /đói meo râu, cần bơm ít máu/ })));
await w.screenshot({ path: SHOT + "33-trang-thai-tim-viec.png" });
await w.getByRole("dialog").locator("input[name=note]").fill("nhận lặt rau quanh xã");
await w.getByRole("dialog").getByRole("button", { name: /đói meo râu/ }).click();
await w.waitForTimeout(1200);
ok("Đổi sang đang rảnh", await seen(w.locator('header button[aria-label="Trạng thái: Đang rảnh"]')));
await w.getByText("Chủ ruộng thấy bạn như vầy").click();
ok("Xem trước thẻ của mình", await seen(w.getByText("7 năm kinh nghiệm")) && await seen(w.getByText("Ghép cây giỏi")));
await w.screenshot({ path: SHOT + "34-trang-chu-nguoi-lam.png", fullPage: true });

// 2. Một người làm khác đang bận (để kiểm tra thứ tự)
const fid = sql("select id from profiles where full_name='Chú Tư'");
sql(`update profiles set lat=10.03, lng=105.78 where id='${fid}'`);
const busy = sql(`select id from auth.users where phone='84911111111'`);
let bid = busy;
if (!bid) {
  bid = sql(`insert into auth.users (id, phone, aud, role) values (gen_random_uuid(), '84911111111', 'authenticated', 'authenticated') returning id`).split("\n")[0];
}
sql(`insert into profiles (id, phone, role) values ('${bid}', '84911111111', 'worker') on conflict (id) do nothing`);
sql(`update profiles set role='worker', full_name='Chị Năm', commune='Tân Phú', lat=10.0305, lng=105.7802, skills='{hai_rau}', mood='ban_ong_tu', mood_at=now() where id='${bid}'`);

// 3. Tin việc + lượt gọi của Anh Bảy
sql(`delete from jobs where owner_id='${fid}' and note='test-rate'`);
const jid = sql(`insert into jobs (owner_id, job_type, work_date, commune, note, status) values ('${fid}', 'hai_rau', current_date, 'Tân Phú', 'test-rate', 'filled') returning id`).split("\n")[0];
sql(`insert into contacts (job_id, from_id, to_id, channel) values ('${jid}', '${wid}', '${fid}', 'call')`);
sql(`insert into applications (job_id, worker_id, status) values ('${jid}', '${wid}', 'chosen')`);

// 4. Chủ ruộng tìm người làm
const F = await session("0912345678"); const f = F.p; cur = f;
await f.goto(BASE + "/nguoi-lam");
const cards = f.locator("article");
await cards.first().waitFor();
const firstName = await cards.first().locator("h3").innerText();
// Tên có thể kèm huy hiệu / nhãn phía sau: so phần đầu
ok("Người đang rảnh lên trước", firstName.trim().startsWith("Anh Bảy"), firstName);
ok("Thấy câu trạng thái", await seen(f.getByText("Đang đói meo râu, cần bơm ít máu")));
ok("Thấy người đang bận", await seen(f.getByText("Đang bận làm cho ông Tư rồi, gọi lại sau đi")));
ok("Thấy sở trường + kinh nghiệm", await seen(cards.first().getByText("Chạy máy cày kỹ")) && await seen(cards.first().getByText("7 năm kinh nghiệm")));
await f.screenshot({ path: SHOT + "35-nguoi-lam-gan-toi.png", fullPage: true });

// 5. Chấm sao
await f.goto(BASE + "/viec-cua-toi");
const rateCard = () => f.locator("article").filter({ hasText: "test-rate" }).first();
const grp = rateCard().getByRole("group", { name: "Chấm sao cho Anh Bảy" });
ok("Có chỗ chấm sao", await seen(grp));
await grp.getByRole("button", { name: "4 sao" }).click();
await f.waitForTimeout(1200);
ok("Đã chấm 4 sao", await seen(rateCard().getByText("Bạn đã chấm 4 sao")));
ok("Sao cộng vào hồ sơ", sql(`select rating_avg||'/'||rating_count from profiles where id='${wid}'`) === "4.0/1");
await rateCard().getByRole("group", { name: "Chấm sao cho Anh Bảy" }).getByRole("button", { name: "5 sao" }).click();
await f.waitForTimeout(1200);
ok("Chấm lại thành 5 sao", sql(`select rating_avg||'/'||rating_count from profiles where id='${wid}'`) === "5.0/1");
await f.screenshot({ path: SHOT + "36-cham-sao.png", fullPage: true });

// 6. RLS: không chấm được người chưa liên hệ
const rls = execSync(`psql -qAt postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${fid}\\",\\"role\\":\\"authenticated\\"}'; insert into ratings (job_id, from_id, to_id, stars) values ('${jid}', '${fid}', '${bid}', 1);" 2>&1 || true`).toString();
ok("Không chấm được người chưa gọi", /row-level security/.test(rls), rls.trim().slice(0, 80));

// 7. Người làm thấy sao
cur = w;
await w.reload();
ok("Người làm thấy sao", await seen(w.locator('nav button[aria-label^="Đánh giá"]', { hasText: "5 sao (1)" })));
ok("Không lỗi JS", errs.length === 0, errs.join("|"));
console.log(R.join("\n")); console.log(R.filter((x) => x.startsWith("PASS")).length + "/" + R.length);
await b.close();
