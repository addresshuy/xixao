// Cảnh báo sâu bệnh theo thửa: thông báo đầu ngày (sắp tới giai đoạn hay bị / bà con gần báo bị) + khung 🚨 trên trang thửa.
// Cần .env.local có CRON_SECRET=test-cron-secret (xem e2e/README.md).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const CRON = process.env.CRON_SECRET ?? "test-cron-secret";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const cron = () => fetch(BASE + "/api/cron/hang-ngay", { headers: { authorization: `Bearer ${CRON}` } });

const E = sql("select id from profiles where phone='84900000001'"); // nông dân nhận cảnh báo (10.35, 105.95)
const F = sql("select id from profiles where phone='84912345678'"); // cách ~7 km
const W = sql("select id from profiles where phone='84987654321'");
const clean = () => {
  sql("delete from posts where body like 'test-pest%'");
  sql("delete from plots where name like 'test-pest%'");
  sql("delete from notifications where kind='pest_alert'");
};
clean();

// 1. Lúa ngày thứ 12: 3 ngày nữa tới giai đoạn rầy nâu, đạo ôn
const P = sql(`insert into plots (owner_id, name, crop, start_date, harvest_date) values ('${E}','test-pest lúa','lua',current_date-12,current_date+80) returning id`);
let r = await cron();
ok("Cron chạy", r.status === 200, String(r.status));
let n = sql(`select title || ' | ' || body || ' | ' || url from notifications where kind='pest_alert' and user_id='${E}'`);
ok("Nhắc sắp tới giai đoạn hay bị bệnh", n.includes("Sắp tới giai đoạn hay bị Rầy nâu") && n.includes("test-pest lúa") && n.includes("ngày thứ 12"), n);
ok("Mở thẳng ô sâu bệnh của thửa", n.endsWith(`/ruong-cua-toi/${P}?mo=sau`), n);

// 2. Bà con gần báo bị đạo ôn (2 người), 1 người ở xa, 1 bài của chính mình, 1 bài cũ, 1 bài cây khác
const post = (author, extra) =>
  sql(`insert into posts (author_id, kind, body, crop, pest_key, lat, lng, district, commune${extra.cols ?? ""}) values ('${author}','hoi','test-pest ${extra.tag}','${extra.crop ?? "lua"}','${extra.pest ?? "dao-on"}',${extra.lat ?? 10.3},${extra.lng ?? 105.9},'Châu Thành','Tân Phú'${extra.vals ?? ""}) returning id`);
post(F, { tag: "gần 1" });
post(F, { tag: "gần 1 lần 2" });
const latest = post(W, { tag: "gần 2", lat: 10.31, lng: 105.91 });
post(W, { tag: "xa", lat: 11.2, lng: 106.8, pest: "ray-nau" });
post(E, { tag: "của mình", pest: "sau-cuon-la" });
post(F, { tag: "cũ", pest: "ray-nau", cols: ", created_at", vals: ", now() - interval '20 days'" });
post(F, { tag: "cây khác", crop: "xoai", pest: "than-thu-xoai" });
sql("delete from notifications where kind='pest_alert'");
r = await cron();
n = sql(`select title || ' | ' || url from notifications where kind='pest_alert' and user_id='${E}'`);
ok("Cảnh báo bà con gần báo bị (đếm theo người)", n.includes("Gần bạn có 2 bà con báo bị Đạo ôn"), n);
ok("Chỉ 1 cảnh báo / người / ngày", sql(`select count(*) from notifications where kind='pest_alert' and user_id='${E}'`) === "1");
ok("Không cảnh báo người tự đăng bệnh đó", sql(`select count(*) from notifications where kind='pest_alert' and user_id='${W}'`) === "0");
await cron();
ok("Chạy lại không nhắc trùng", sql(`select count(*) from notifications where kind='pest_alert' and user_id='${E}'`) === "1");

// 3. Trang thửa: khung 🚨 Gần bạn
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const c = await b.newContext({ ...devices["Pixel 7"] });
c.setDefaultTimeout(10000);
await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (x) => x.abort());
const p = await c.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
try {
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill("0900000001");
  await p.locator("input[name=agree]:visible").check();
  await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/trang-chu|ho-so|chon-vai-tro/);
  await p.goto(`${BASE}/ruong-cua-toi/${P}`);
  ok("Ô sâu bệnh báo Gần bạn", await p.locator(":text(\"Gần bạn\"):visible").first().waitFor().then(() => true, () => false));
  const prog = p.getByRole("region", { name: "Tiến độ theo giai đoạn" }).filter({ visible: true });
  await prog.getByRole("button", { name: /^Chăm sóc/ }).click();
  const sp = await prog.locator("[data-testid=stage-pests]").innerText();
  ok("Giai đoạn chăm sóc ghi sâu bệnh hay gặp, ghi rõ bệnh bà con đang báo", sp.includes("Đạo ôn") && sp.includes("Bà con g") && sp.includes("Chăm sóc hay gặp"), sp);
  await p.goto(`${BASE}/ruong-cua-toi/${P}?mo=sau`);
  const box = p.locator("[data-testid=pest-nearby]:visible");
  await box.waitFor();
  const t = await box.innerText();
  ok("Khung bà con gần báo: Đạo ôn 2 người", t.includes("Đạo ôn") && t.includes("2 người báo"), t);
  ok("Không tính bài ở xa, bài cũ, cây khác, bài của mình", !t.includes("Rầy nâu") && !t.includes("Sâu cuốn lá") && !t.includes("Thán thư"), t);
  await box.getByRole("link").first().click();
  await p.waitForURL(/\/bang-tin\//);
  ok("Bấm vào mở bài mới nhất", p.url().endsWith(`/bang-tin/${latest}`), p.url());
  sql(`update posts set status='hidden' where id='${latest}'`);
  await p.goto(`${BASE}/ruong-cua-toi/${P}?mo=sau`);
  const t2 = await p.locator("[data-testid=pest-nearby]:visible").innerText();
  ok("Bài bị ẩn không tính", t2.includes("1 người báo"), t2);
  sql(`delete from posts where body like 'test-pest%' and author_id<>'${E}'`);
  await p.goto(`${BASE}/ruong-cua-toi/${P}?mo=sau`);
  await p.locator(":text(\"Rầy nâu\"):visible").first().waitFor().catch(() => {});
  ok("Không ai báo thì không hiện khung", (await p.locator("[data-testid=pest-nearby]:visible").count()) === 0 && (await p.locator(":text(\"Rầy nâu\"):visible").count()) > 0);
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Lỗi", false, e.message.split("\n")[0]);
  await p.screenshot({ path: "/tmp/pest-fail.png", fullPage: true });
}
await b.close();
clean();
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
process.exit(R.some((x) => x.startsWith("FAIL")) ? 1 : 0);
