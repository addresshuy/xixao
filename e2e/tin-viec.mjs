// Đăng việc từ tiến độ mùa vụ: tên việc đã chọn được giữ lại làm tiêu đề tin,
// không hỏi lại "Làm việc gì?", ghi thêm việc phát sinh ngay dưới việc đã chọn.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const sql = (q) => execSync(`psql -v ON_ERROR_STOP=1 -qAt postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "${q}"`).toString().trim();
const R = []; const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const c = await b.newContext({ ...devices["Pixel 7"] }); c.setDefaultTimeout(10000);
await c.route(/api\.open-meteo\.com/, (r) => r.abort());
const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
process.on("uncaughtException", async (e) => { console.log(R.join("\n")); console.log("ERROR", e.message.split("\n").slice(0, 12).join("\n"), p.url()); await p.screenshot({ path: "/tmp/fail.png", fullPage: true }); process.exit(1); });

await p.goto(BASE + "/dang-nhap");
await p.locator("#phone:visible").fill("0912345678");
await p.locator("input[name=agree]:visible").check(); await p.getByRole("button", { name: "Gửi mã" }).click();
await p.locator("#otp:visible").fill("123456");
await p.getByRole("button", { name: "Xác nhận" }).click();
await p.waitForURL((u) => !u.pathname.startsWith("/dang-nhap"));
sql("update public.profiles set role = 'farmer', full_name = coalesce(full_name, 'Bác Ba'), lat = coalesce(lat, 10.03), lng = coalesce(lng, 105.78) where phone like '%912345678'");
const fid = sql("select id from public.profiles where phone like '%912345678'");
// Thửa thanh long tự thêm, việc đầu tiên là "Xử lý ra hoa (thắp đèn)" hôm nay
const tasks = JSON.stringify([
  { key: "t1", title: "Xử lý ra hoa (thắp đèn)", stage: "tr", day: 0, workers: 2 },
  { key: "t2", title: "Tỉa nụ, tỉa trái", stage: "rh", day: 15, workers: 2, job: "hai_trai" },
  { key: "t3", title: "Thu hoạch thanh long", stage: "th", day: 35, workers: 3, job: "hai_trai" },
]).replace(/"/g, '\\"');
const plot = sql(`insert into public.plots (owner_id, name, crop, crop_name, crop_icon, start_date, harvest_date, custom_tasks) values ('${fid}', 'test-tin-viec Thanh long', 'khac', 'Thanh long', '🐉', current_date, current_date + 35, '${tasks}'::jsonb) returning id`).split("\n")[0];

await p.goto(BASE + "/ruong-cua-toi/" + plot);
const prog = p.getByRole("region", { name: "Tiến độ theo giai đoạn" });
ok("Có tiến độ", await seen(prog));
await prog.getByRole("button", { name: /^Thuê người cho/ }).click();
await prog.getByRole("link", { name: /Đăng 1 tin cho 1 việc/ }).click();
await p.waitForURL(/dang-viec/);
ok("Giữ việc đã chọn", await seen(p.getByText("Xử lý ra hoa (thắp đèn)")));
ok("Không hỏi lại Cần làm việc gì", (await p.getByText("Làm việc gì?").filter({ visible: true }).count()) === 0);
ok("Có chọn ngày làm", await seen(p.getByText("Ngày nào làm?")));
ok("Có ô ghi thêm việc phát sinh", await seen(p.getByText("Ghi thêm việc phát sinh (nếu có)")));
ok("Chỉ một ô ghi chú", (await p.locator("textarea[name=note]").count()) === 1);
const chores = p.getByTestId("extra-chores");
await chores.getByRole("button", { name: "+ Tưới nước" }).click();
await chores.getByRole("button", { name: "+ Phun thuốc" }).click();
await chores.getByRole("button", { name: "+ Tưới nước" }).click();
ok("Bấm nhanh điền ghi chú, không lặp", (await p.locator("#note").inputValue()) === "Tưới nước, phun thuốc", await p.locator("#note").inputValue());
await p.locator("#note").fill((await p.locator("#note").inputValue()) + ". Mang theo đèn pin");
ok("Loại việc chọn sẵn, đổi được", await seen(p.getByText(/Loại việc: .*Việc đồng áng/)));
await p.locator("#wage_amount").fill("300");
await p.screenshot({ path: SHOT + "70-dang-viec-tu-tien-do.png", fullPage: true });
await p.getByRole("button", { name: "Xem lại rồi đăng" }).click();
await p.getByRole("button", { name: "Đăng việc" }).click();
await p.waitForURL(/viec-cua-toi/);
const note = sql(`select note from public.jobs where plot_id = '${plot}' order by created_at desc limit 1`);
ok("Ghi chú lưu đúng khuôn", note === "Việc cần làm:\n• Xử lý ra hoa (thắp đèn)\nGhi thêm: Tưới nước, phun thuốc. Mang theo đèn pin", JSON.stringify(note));
const jid = sql(`select id from public.jobs where plot_id = '${plot}' order by created_at desc limit 1`);

// Người làm xem tin: tên việc làm tiêu đề, phần ghi thêm hiện riêng
await p.goto(BASE + "/viec/" + jid);
ok("Tiêu đề là tên việc", await seen(p.getByRole("heading", { name: "Xử lý ra hoa (thắp đèn)" })));
const box = p.getByTestId("job-tasks");
ok("Danh sách việc cần làm", await seen(box.getByText("Việc cần làm")));
ok("Phần ghi thêm", await seen(box.getByText("Tưới nước, phun thuốc. Mang theo đèn pin")));
await p.screenshot({ path: SHOT + "71-tin-viec-tu-tien-do.png", fullPage: true });

// Đăng việc thường (không từ tiến độ) vẫn hỏi loại việc như cũ
await p.goto(BASE + "/dang-viec");
ok("Tin thường vẫn hỏi loại việc", await seen(p.getByText("Làm việc gì?")));
ok("Tin thường có ô ghi chú cuối", await seen(p.getByText("Ghi chú (bấm để nói)")));

sql(`delete from public.jobs where plot_id = '${plot}'`);
sql(`delete from public.plots where id = '${plot}'`);
ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length} PASS`);
await b.close();
