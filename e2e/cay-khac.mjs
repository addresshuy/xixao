// Cây khác: nông dân tự thêm cây không có trong danh sách (tên, hình, bao lâu thu hoạch, số ký),
// soạn lịch việc theo giai đoạn, xem tiến độ, thuê người theo giai đoạn, sửa việc, trồng lại dùng lịch cũ.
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
await p.getByRole("button", { name: "Ớt", exact: true }).click();
ok("Gợi ý điền tên", (await p.locator("#crop_name:visible").inputValue()) === "Ớt");
ok("Gợi ý chọn hình", (await p.locator('button[aria-label="Hình 🌶️"]:visible').getAttribute("aria-pressed")) === "true");
const start = await p.locator("#start_date:visible").inputValue();
const plus = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
ok("Gợi ý điền ngày thu hoạch", (await p.locator("#harvest_date:visible").inputValue()) === plus(start, 105));
ok("Gợi ý việc riêng cho ớt", await seen(p.getByText("Phun phòng thán thư")));
ok("Nhóm cây chọn sẵn", (await p.getByRole("button", { name: "Rau ăn trái, dây leo" }).getAttribute("aria-pressed")) === "true");
// Tự gõ tên khác + chọn 4 tháng + đổi hình
await p.locator("#crop_name:visible").fill("Ớt chỉ thiên");
ok("Tên lạ: lịch theo nhóm cây", await seen(p.getByText("Cắm chà, làm giàn")));
await p.locator('button[aria-label="Hình 🌿"]:visible').click();
await p.getByRole("button", { name: "4 tháng" }).click();
ok("Chọn 4 tháng", (await p.locator("#harvest_date:visible").inputValue()) === plus(start, 120));
// Đổi ngày trồng: ngày thu hoạch dời theo
const start2 = plus(start, -10);
await p.locator("#start_date:visible").fill(start2);
ok("Đổi ngày trồng dời ngày thu", (await p.locator("#harvest_date:visible").inputValue()) === plus(start2, 120));
// Sửa lịch việc: bỏ 1 việc, thêm người, thêm việc riêng
await p.getByRole("button", { name: "Bỏ việc: Cắm chà, làm giàn" }).click();
await p.getByRole("button", { name: "Thêm người: Hái trái đợt 1" }).click();
ok("Thêm người", await seen(p.getByLabel("4 người")));
await p.getByRole("button", { name: "Thêm việc của tôi" }).click();
await p.locator("#new_task").fill("Tưới nước");
await p.locator("#new_stage").selectOption("cs");
await p.locator("#new_day").fill(plus(start2, 20));
await p.getByRole("button", { name: "Thêm việc này" }).click();
ok("Thêm việc riêng", await seen(p.getByRole("button", { name: "Bỏ việc: Tưới nước" })));
await p.locator("#kg:visible").fill("1500");
await p.locator("input[name=name]:visible").fill("Liếp ớt sau nhà");
await p.locator("input[name=area]:visible").fill("2");
await p.screenshot({ path: SHOT + "60-cay-khac.png", fullPage: true });
await p.getByRole("button", { name: "Lưu và xem kế hoạch" }).click();
await p.waitForURL(/\/ruong-cua-toi\/[0-9a-f-]{36}/);
const row = sql("select crop || '|' || crop_name || '|' || crop_icon || '|' || coalesce(expected_kg::int::text, '') || '|' || (harvest_date - start_date) from public.plots order by created_at desc limit 1");
ok("Lưu đúng vào DB", row === "khac|Ớt chỉ thiên|🌿|1500|120", row);
const ct = JSON.parse(sql("select custom_tasks from public.plots order by created_at desc limit 1"));
ok("Lưu lịch việc", ct.length === 7 && !ct.some((t) => t.title === "Cắm chà, làm giàn") && ct.some((t) => t.title === "Tưới nước" && t.day === 20) && ct.find((t) => t.title === "Hái trái đợt 1").workers === 4, JSON.stringify(ct.map((t) => t.title)));
ok("Thu hoạch ở cuối", ct[ct.length - 1].stage === "th");
ok("Tiêu đề có hình cây", await seen(p.getByRole("heading", { name: "Liếp ớt sau nhà" })));
await p.screenshot({ path: SHOT + "61-thua-cay-khac.png", fullPage: true });
// Tiến độ theo giai đoạn: trồng 10 ngày trước, đang ở Chăm sóc
const prog = p.getByRole("region", { name: "Tiến độ theo giai đoạn" });
ok("Có tiến độ giai đoạn", await seen(prog));
ok("Chuẩn bị đã xong", await seen(prog.getByRole("button", { name: "Chuẩn bị, đã xong" })));
ok("Trồng 10 ngày, chưa tới Chăm sóc", await seen(prog.getByRole("button", { name: "Trồng, đang làm" })));
// Lùi ngày trồng để tới giai đoạn chăm sóc
sql("update public.plots set start_date = start_date - 10 where id = (select id from public.plots order by created_at desc limit 1)");
await p.reload();
ok("Đang ở Chăm sóc", await seen(prog.getByRole("button", { name: "Chăm sóc, đang làm" })));
await prog.getByRole("button", { name: /^Thu hoạch/ }).click();
ok("Xem giai đoạn thu hoạch", await seen(prog.getByText("Hái trái đợt 2")));
ok("Chưa tới thu hoạch thì không thuê người, không có ô tích", (await prog.getByRole("button", { name: /Thuê người|Tích đã xong/ }).count()) === 0);
await prog.getByRole("button", { name: /^Chăm sóc/ }).click();
const CARE = await prog.getByRole("button", { name: /Tích đã xong/ }).count();
await prog.getByRole("button", { name: "Thuê người cho chăm sóc" }).click();
ok("Chọn sẵn việc của giai đoạn", CARE > 1 && (await prog.getByRole("link", { name: `Đăng 1 tin cho ${CARE} việc` }).count()) === 1, String(CARE));
await p.screenshot({ path: SHOT + "62-tien-do-giai-doan.png", fullPage: true });
await prog.getByRole("link", { name: `Đăng 1 tin cho ${CARE} việc` }).click();
await p.waitForURL(/dang-viec/);
ok("Đăng tin cho cả giai đoạn", await seen(p.getByText(`Người làm sẽ làm ${CARE} việc`)));
await p.goBack(); await p.waitForURL(/ruong-cua-toi\/[0-9a-f-]{36}/);
ok("Không còn ô Việc riêng", (await p.locator("button[aria-haspopup=dialog]:visible", { hasText: /^Việc/ }).count()) === 0);
await prog.getByRole("button", { name: /^Chăm sóc/ }).click();
ok("Có việc tự thêm", await seen(prog.getByText("Tưới nước")));
ok("Không có link sổ tay theo cây", (await p.getByText("Cách trồng").filter({ visible: true }).count()) === 0);
// Sửa việc sau khi đã tạo thửa
await p.getByRole("link", { name: /Sửa việc/ }).filter({ visible: true }).click();
await p.waitForURL(/sua-viec/);
await p.getByRole("button", { name: "Bỏ việc: Tưới nước" }).click();
await p.getByRole("button", { name: "Lưu lịch việc" }).click();
await p.waitForURL(/ruong-cua-toi\/[0-9a-f-]{36}#tien-do/);
const ct2 = JSON.parse(sql("select custom_tasks from public.plots order by created_at desc limit 1"));
ok("Sửa việc lưu được", ct2.length === 6 && !ct2.some((t) => t.title === "Tưới nước"));

// Trang chủ và danh sách thửa hiện hình cây tự thêm
await p.goto(BASE + "/ruong-cua-toi");
ok("Danh sách thửa", await seen(p.getByText("Liếp ớt sau nhà")));
await p.goto(BASE + "/cua-toi");
ok("Trang chủ có thửa", await seen(p.getByText("Liếp ớt sau nhà")));
await p.screenshot({ path: SHOT + "63-trang-chu-cay-khac.png", fullPage: true });

// Trồng lại: cây đã trồng hiện ra, dùng lại lịch việc cũ
await p.goto(BASE + "/ruong-cua-toi/them");
await p.locator("label", { hasText: "Cây khác" }).click();
await p.getByRole("button", { name: "Ớt chỉ thiên" }).click();
ok("Trồng lại dùng lịch cũ", (await seen(p.getByText("Hái trái đợt 1"))) && (await p.getByText("Tưới nước").count()) === 0 && (await p.getByText("Cắm chà, làm giàn").count()) === 0);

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
