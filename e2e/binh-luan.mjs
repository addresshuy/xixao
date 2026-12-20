// Bình luận ngay trên bảng tin: bấm Hay tại chỗ, bấm Bình luận mở khung từ dưới lên (xem + viết), không chuyển trang.
// Cần 0912345678 (chủ ruộng) và 0987654321 (người làm) như các bộ khác.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
let cur;
process.on("uncaughtException", async (e) => {
  console.log(R.join("\n"));
  console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url());
  await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true });
  process.exit(1);
});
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
  await p.waitForURL(/chon-vai-tro|ho-so|trang-chu|cho/);
  return p;
}

const fid = sql("select id from profiles where phone='84912345678'");
const wid = sql("select id from profiles where phone='84987654321'");
sql(`delete from posts where body like 'test-bl%'`);
// Đặt người làm gần chủ ruộng (bài nằm trong "Gần tôi"), không phụ thuộc bộ test nào chạy trước
sql(`update profiles w set lat=f.lat + 0.01, lng=f.lng + 0.01, commune=f.commune, district=f.district from profiles f where f.id='${fid}' and w.id='${wid}'`);
const P = sql(`insert into posts (author_id, kind, body, commune, district, lat, lng) select '${fid}', 'hoi', 'test-bl Lúa bị vàng lá, bà con chỉ giùm', commune, district, lat, lng from profiles where id='${fid}' returning id`).split("\n")[0];
sql(`insert into post_comments (post_id, author_id, body) values ('${P}', '${fid}', 'test-bl Ruộng tui ở Tân Phú')`);

const W = await session("0987654321"); cur = W;
for (const where of ["/trang-chu", "/bang-tin?xa=tat-ca"]) {
  await W.goto(BASE + where);
  const card = W.locator("article").filter({ hasText: "test-bl Lúa bị vàng lá" }).first();
  ok(`${where}: thấy bài`, await seen(card));
  if (where === "/trang-chu") {
    await card.getByRole("button", { name: /Hay/ }).click();
    ok("Bấm Hay tại chỗ, không chuyển trang", await seen(card.getByRole("button", { name: "👍 Hay · 1" })) && W.url().endsWith(where));
    await W.waitForTimeout(800);
    ok("Hay lưu vào DB", sql(`select count(*) from post_likes where post_id='${P}' and user_id='${wid}'`) === "1");
  }
  await card.getByRole("button", { name: /trả lời|Trả lời/ }).click();
  const sheet = W.locator("[data-testid=comment-sheet]:visible");
  ok(`${where}: mở khung bình luận`, await seen(sheet.getByText("test-bl Ruộng tui ở Tân Phú")));
  ok(`${where}: vẫn ở trang cũ`, W.url().endsWith(where));
  if (where === "/trang-chu") {
    await sheet.locator("textarea[name=body]").fill("test-bl Thiếu đạm đó, bón thêm urê");
    await W.screenshot({ path: SHOT + "90-khung-binh-luan.png" });
    await sheet.getByRole("button", { name: "Gửi" }).click();
    ok("Bình luận mới hiện ngay trong khung", await seen(sheet.getByText("test-bl Thiếu đạm đó, bón thêm urê")));
    ok("Ô viết được xoá", (await sheet.locator("textarea[name=body]").inputValue()) === "");
    ok("Lưu vào DB", sql(`select count(*) from post_comments where post_id='${P}' and author_id='${wid}'`) === "1");
    await W.getByRole("button", { name: "Đóng" }).click();
    ok("Đóng khung, số trả lời cập nhật", await seen(card.getByRole("button", { name: "💬 2 trả lời" })));
  } else {
    ok("Bảng tin thấy 2 trả lời", await seen(sheet.getByText("test-bl Thiếu đạm đó, bón thêm urê")));
    await W.keyboard.press("Escape");
  }
}
// Chạm nội dung vẫn mở cả bài
await W.goto(BASE + "/trang-chu");
await W.locator("article").filter({ hasText: "test-bl Lúa bị vàng lá" }).first().getByText("test-bl Lúa bị vàng lá").click();
await W.waitForURL(`**/bang-tin/${P}`);
ok("Chạm nội dung mở cả bài", true);

ok("Không lỗi JS", errs.length === 0, errs.join(" | "));
sql(`delete from posts where id='${P}'`);
await b.close();
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
