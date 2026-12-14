// Cây khác: nông dân tự thêm cây không có trong danh sách (tên, hình, bao lâu thu hoạch, số ký).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123", SHOT = (process.env.SHOT_DIR ?? "/tmp/xixao-shots/");
const sql = (q) => execSync(`psql -qAt postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "${q}"`).toString().trim();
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
// Chủ ruộng test: đặt vai trò bằng SQL nếu là tài khoản mới
sql("update public.profiles set role = 'farmer', full_name = coalesce(full_name, 'Bác Ba'), lat = coalesce(lat, 10.03), lng = coalesce(lng, 105.78) where phone like '%912345678'");
const before = Number(sql("select count(*) from public.plots p join public.profiles f on f.id = p.owner_id where f.phone like '%912345678'"));

await p.goto(BASE + "/ruong-cua-toi/them");
const other = p.locator("label", { hasText: "Cây khác" });
ok("Có ô Cây khác", await seen(other));
await other.click();
ok("Hiện ô gõ tên cây", await seen(p.locator("#crop_name:visible")));
// Lưu khi chưa gõ tên: trình duyệt chặn (required)
ok("Tên cây bắt buộc", await p.locator("#crop_name:visible").evaluate((el) => el.required));
// Chạm gợi ý "Ớt": điền tên, hình, ngày thu hoạch = ngày trồng + 90
await p.getByRole("button", { name: "🌶️ Ớt" }).click();
ok("Gợi ý điền tên", (await p.locator("#crop_name:visible").inputValue()) === "Ớt");
ok("Gợi ý chọn hình", (await p.locator('button[aria-label="Hình 🌶️"]:visible').getAttribute("aria-pressed")) === "true");
const start = await p.locator("#start_date:visible").inputValue();
const plus = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
ok("Gợi ý điền ngày thu hoạch", (await p.locator("#harvest_date:visible").inputValue()) === plus(start, 90));
// Tự gõ tên khác + chọn 4 tháng + đổi hình
await p.locator("#crop_name:visible").fill("Ớt chỉ thiên");
await p.locator('button[aria-label="Hình 🌿"]:visible').click();
await p.getByRole("button", { name: "4 tháng" }).click();
ok("Chọn 4 tháng", (await p.locator("#harvest_date:visible").inputValue()) === plus(start, 120));
// Đổi ngày trồng: ngày thu hoạch dời theo
const start2 = plus(start, -10);
await p.locator("#start_date:visible").fill(start2);
ok("Đổi ngày trồng dời ngày thu", (await p.locator("#harvest_date:visible").inputValue()) === plus(start2, 120));
await p.locator("#kg:visible").fill("1500");
await p.locator("input[name=name]:visible").fill("Liếp ớt sau nhà");
await p.locator("input[name=area]:visible").fill("2");
await p.screenshot({ path: SHOT + "60-cay-khac.png", fullPage: true });
await p.getByRole("button", { name: "Lưu và xem kế hoạch" }).click();
await p.waitForURL(/\/ruong-cua-toi\/[0-9a-f-]{36}/);
const row = sql("select crop || '|' || crop_name || '|' || crop_icon || '|' || coalesce(expected_kg::int::text, '') || '|' || (harvest_date - start_date) from public.plots order by created_at desc limit 1");
ok("Lưu đúng vào DB", row === "khac|Ớt chỉ thiên|🌿|1500|120", row);
ok("Tiêu đề có hình cây", await seen(p.getByRole("heading", { name: "🌿 Liếp ớt sau nhà" })));
await p.screenshot({ path: SHOT + "61-thua-cay-khac.png", fullPage: true });
const viec = p.locator("button[aria-haspopup=dialog]", { hasText: "Việc" }).first();
await viec.click();
const dlg = p.getByRole("dialog", { name: "Việc của thửa" });
ok("Có lịch việc chung", await seen(dlg.getByText("Bón phân, làm cỏ lần 1")));
ok("Có việc thu hoạch", await seen(dlg.getByText(/Thu hoạch$/)));
ok("Không có link sổ tay theo cây", (await dlg.getByText("📖 Cách trồng").count()) === 0);
await p.screenshot({ path: SHOT + "62-viec-cay-khac.png" });
await p.getByRole("button", { name: "Đóng" }).click();

// Trang chủ và danh sách thửa hiện hình cây tự thêm
await p.goto(BASE + "/ruong-cua-toi");
ok("Danh sách thửa", await seen(p.getByText("🌿 Liếp ớt sau nhà")));
await p.goto(BASE + "/trang-chu");
ok("Trang chủ có thửa", await seen(p.getByText("Liếp ớt sau nhà")));
await p.screenshot({ path: SHOT + "63-trang-chu-cay-khac.png", fullPage: true });

// Cây trong danh sách vẫn như cũ
await p.goto(BASE + "/ruong-cua-toi/them");
await p.locator("label", { hasText: "Lúa" }).first().click();
ok("Lúa không hiện ô tên cây", (await p.locator("#crop_name").count()) === 0);
ok("Lúa tự tính ngày thu hoạch", (await p.locator("#harvest_date:visible").inputValue()) !== "");
const now = Number(sql("select count(*) from public.plots p join public.profiles f on f.id = p.owner_id where f.phone like '%912345678'"));
ok("Thêm đúng 1 thửa", now === before + 1);
ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
await b.close();
