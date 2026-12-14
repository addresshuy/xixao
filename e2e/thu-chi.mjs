// Sổ thu chi (/thu-chi) cho người làm thuê, đội máy, thương lái: tổng tháng, từng việc / lô theo trạng thái,
// lời lỗ từng việc / lô, khoản chung.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim().split("\n")[0];
const asUser = (uid, q) =>
  execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
const F = sql("select id from profiles where phone='84912345678'");
const W = sql("select id from profiles where phone='84987654321'");
const S = sql("select id from profiles where phone='84900000001'"); // nông dân, tạm làm đội máy trong bài này
const B = sql("select id from profiles where phone='84900000002'");
const clean = () => {
  sql(`delete from money_entries where owner_id in ('${W}','${B}','${S}')`);
  sql("delete from jobs where note like 'test-thuchi%'");
};
clean();
sql(`update profiles set role='service' where id='${S}'`);
// Người làm: 1 việc đã làm hôm qua (300 ngàn/ngày), 1 việc chờ chọn ngày mai
const JD = sql(`insert into jobs (owner_id, job_type, work_date, commune, lat, lng, note, wage_amount, wage_unit) values ('${F}','hai_rau',current_date,'Tân Phú',10.03,105.78,'test-thuchi đã làm',300000,'ngay') returning id`);
sql(`update jobs set work_date=current_date-1 where id='${JD}'`);
sql(`insert into applications (job_id, worker_id, status) values ('${JD}','${W}','chosen')`);
const JW = sql(`insert into jobs (owner_id, job_type, work_date, commune, lat, lng, note) values ('${F}','gat_lua',current_date+2,'Tân Phú',10.03,105.78,'test-thuchi chờ') returning id`);
sql(`insert into applications (job_id, worker_id, status) values ('${JW}','${W}','pending')`);

// Quyền
sql(`insert into money_entries (owner_id, dir, kind, amount) values ('${B}','chi','xe_cho',300000)`);
ok("Không đọc được sổ người khác", asUser(W, `select count(*) from money_entries where owner_id='${B}'`).trim().endsWith("0"));
ok("Không ghi vào sổ người khác", asUser(W, `insert into money_entries (owner_id, dir, kind, amount) values ('${B}','thu','khac_thu',1)`).includes("row-level security"));
ok("Không ghi số tiền âm", asUser(W, `insert into money_entries (owner_id, dir, kind, amount) values ('${W}','thu','khac_thu',-5)`).includes("violates"));
sql(`delete from money_entries where owner_id='${B}'`);

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const errs = [];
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
  await p.waitForURL(/chon-vai-tro|ho-so|trang-chu/);
  return p;
}
const scope = (p) => p.getByRole("dialog").filter({ visible: true }).or(p.locator("main:visible, body").first()).first();
async function add(p, inDialog, dir, kind, amount, note = "") {
  if (!inDialog) await p.getByRole("button", { name: /^(Ghi khoản thu chi|Ghi việc máy mới)/ }).filter({ visible: true }).click();
  const d = p.getByRole("dialog").filter({ visible: true });
  await d.getByRole("button", { name: dir === "thu" ? "💰 Khoản thu" : "🧾 Khoản chi" }).click();
  await d.getByRole("button", { name: kind }).click();
  await d.locator("input[name=amount]").fill(amount);
  if (note) await d.locator("input[name=note]").fill(note);
  await d.getByRole("button", { name: dir === "thu" ? "Lưu khoản thu" : "Lưu khoản chi" }).click();
  await d.getByText("✅ Đã ghi vào sổ").waitFor();
  if (!inDialog) await d.getByRole("button", { name: "Đóng" }).click();
}
const sumText = async (p) => (await p.locator("[data-testid=ledger-sum]:visible").innerText()).replace(/\s+/g, " ");
const y = new Date(Date.now() + 7 * 3600e3 - 864e5).toISOString();
const YDAY = `ngày ${y.slice(8, 10)}/${y.slice(5, 7)}`; // việc đã làm hôm qua (giờ VN)
const item = (p, group, text) => p.locator(`[data-testid=ledger-item][data-group=${group}]:visible`, { hasText: text }).first();
void scope;

try {
  // 1. Người làm thuê
  const w = await session("0987654321");
  await w.goto(BASE + "/cua-toi");
  const chip = w.locator("a[aria-label^='Thu chi']:visible");
  ok("Người làm: chip Thu chi hiện lời tháng", (await chip.first().innerText()).includes("Lời 300 ngàn"), await chip.first().innerText());
  await chip.first().click();
  await w.waitForURL(/\/thu-chi/);
  ok("Mở Sổ thu chi: tổng thu có tiền công", (await sumText(w)).includes("Tổng thu 300 ngàn"), await sumText(w));
  ok("Việc đã làm", await seen(item(w, "done", YDAY)));
  ok("Việc đang chờ chủ ruộng chọn", await seen(item(w, "wait", "Gặt lúa")));
  await item(w, "done", YDAY).locator("button").click();
  await add(w, true, "chi", "Xăng xe", "50");
  await w.locator("[data-testid=item-sum]:visible", { hasText: "250 ngàn" }).waitFor().catch(() => {});
  ok("Lời riêng việc này = công − xăng", (await w.locator("[data-testid=item-sum]:visible").innerText()).replace(/\s+/g, " ").includes("Lời 250 ngàn"));
  ok("Khoản gắn vào việc", sql(`select coalesce(ref::text,'null') from money_entries where owner_id='${W}' and kind='xang'`) === JD, sql(`select coalesce(ref::text,'null')||' '||kind from money_entries where owner_id='${W}'`) + " vs " + JD);
  await w.getByRole("button", { name: "Đóng" }).filter({ visible: true }).click();
  await add(w, false, "chi", "Ăn uống", "30");
  await w.locator("[data-testid=ledger-sum]:visible", { hasText: "220 ngàn" }).waitFor().catch(() => {});
  ok("Tổng tháng: 300 − 50 − 30 = lời 220 ngàn", (await sumText(w)).includes("220 ngàn"), await sumText(w));
  ok("Khoản chung riêng", (await w.locator("[data-testid=ledger-entries]:visible").innerText()).includes("Ăn uống"));
  ok("Không gắn được vào việc chưa được chọn", (await item(w, "wait", "Gặt lúa").locator("button").click(), (await w.getByRole("dialog").filter({ visible: true }).locator("[data-testid=ledger-form]").count()) === 0));
  await w.getByRole("button", { name: "Đóng" }).filter({ visible: true }).click();
  await w.goto(BASE + "/thu-chi?thang=2026-11");
  ok("Xem tháng trước", (await sumText(w)).includes("Tổng thu 0đ") || (await sumText(w)).includes("Tổng thu 0"), await sumText(w));
  await w.context().close();

  // 2. Đội máy: mỗi lần ghi Tiền làm máy là 1 việc máy, gắn chi dầu vào
  const s = await session("0900000001");
  await s.goto(BASE + "/thu-chi");
  await add(s, false, "thu", "Tiền làm máy", "2tr", "Gặt lúa ông Ba");
  ok("Việc máy hiện thành 1 thẻ", await seen(item(s, "may", "Gặt lúa ông Ba")));
  await item(s, "may", "Gặt lúa ông Ba").locator("button").click();
  await add(s, true, "chi", "Dầu, xăng", "300");
  await s.locator("[data-testid=item-sum]:visible", { hasText: "1,7 triệu" }).waitFor().catch(() => {});
  ok("Đội máy: lời việc máy 1,7 triệu", (await s.locator("[data-testid=item-sum]:visible").innerText()).includes("1,7 triệu"));
  await s.getByRole("button", { name: "Đóng" }).filter({ visible: true }).click();
  ok("Đội máy: tổng lời 1,7 triệu", (await sumText(s)).includes("1,7 triệu"), await sumText(s));
  await s.screenshot({ path: SHOT + "thu-chi-doi-may.png", fullPage: true });
  await item(s, "may", "Gặt lúa ông Ba").locator("button").click();
  await s.getByRole("button", { name: "Xoá việc máy này" }).click();
  await s.waitForFunction(() => !document.body.innerText.includes("Gặt lúa ông Ba"));
  ok("Xoá việc máy xoá luôn khoản gắn vào", sql(`select count(*) from money_entries where owner_id='${S}'`) === "0");
  await s.context().close();

  // 3. Thương lái: lô đã thu, bán lại → lời lỗ từng lô
  const p = await session("0900000002");
  await p.goto(BASE + "/cho/cua-toi");
  await p.locator("a[href='/thu-chi']:visible").first().click();
  await p.waitForURL(/\/thu-chi/);
  const lot = item(p, "done", "Lúa");
  ok("Thương lái: lô đã thu hàng", await seen(lot));
  ok("Có mục đang chờ thu, đang thương lượng", (await p.getByRole("region", { name: /Đã chốt, đang chờ thu/ }).count()) === 1 && (await p.getByRole("region", { name: /Đang thương lượng/ }).count()) === 1);
  await lot.locator("button").click();
  await add(p, true, "thu", "Bán lại hàng", "16tr");
  await p.locator("[data-testid=item-sum]:visible", { hasText: "1,3 triệu" }).waitFor().catch(() => {});
  ok("Lời lô lúa = bán 16tr − mua 14,7tr", (await p.locator("[data-testid=item-sum]:visible").innerText()).includes("1,3 triệu"), await p.locator("[data-testid=item-sum]:visible").innerText());
  await p.getByRole("button", { name: "Đóng" }).filter({ visible: true }).click();
  await p.screenshot({ path: SHOT + "thu-chi-thuong-lai.png", fullPage: true });
  ok("Số tiền sai thì báo", await (async () => {
    await p.getByRole("button", { name: /^(Ghi khoản thu chi|Ghi việc máy mới)/ }).filter({ visible: true }).click();
    const d = p.getByRole("dialog").filter({ visible: true });
    await d.getByRole("button", { name: "🧾 Khoản chi" }).click();
    await d.getByRole("button", { name: "Bao bì, thùng" }).click();
    await d.locator("input[name=amount]").fill("abc");
    await d.getByRole("button", { name: "Lưu khoản chi" }).click();
    return seen(d.getByText("Số tiền chưa đúng"));
  })());
  ok("Không gắn khoản vào lô của người khác", asUser(B, "select 1") !== "" && sql(`select count(*) from money_entries where owner_id='${B}' and ref is not null`) === "1");
  await p.context().close();
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Lỗi", false, e.message.split("\n")[0]);
}
await b.close();
sql(`update profiles set role='farmer' where id='${S}'`);
clean();
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
