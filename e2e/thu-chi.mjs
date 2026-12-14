// Sổ thu chi cho người làm thuê, đội máy, thương lái: ô "Thu chi" gộp, lời lỗ tháng này, ghi / xoá khoản.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const asUser = (uid, q) =>
  execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
const W = sql("select id from profiles where phone='84987654321'");
const B = sql("select id from profiles where phone='84900000002'");
sql(`delete from money_entries where owner_id in ('${W}','${B}')`);

// Quyền: chỉ thấy sổ của mình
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
async function add(p, dir, kind, amount, note = "") {
  const d = p.getByRole("dialog").filter({ visible: true });
  await d.getByRole("button", { name: dir === "thu" ? "💰 Khoản thu" : "🧾 Khoản chi" }).click();
  await d.getByRole("button", { name: kind }).click();
  await d.locator("input[name=amount]").fill(amount);
  if (note) await d.locator("input[name=note]").fill(note);
  await d.getByRole("button", { name: dir === "thu" ? "Lưu khoản thu" : "Lưu khoản chi" }).click();
  await d.getByText("✅ Đã ghi vào sổ").waitFor();
}
const sumText = async (p) => (await p.locator("[data-testid=ledger-sum]:visible").innerText()).replace(/\s+/g, " ");

try {
  // 1. Người làm thuê
  const w = await session("0987654321");
  await w.goto(BASE + "/cua-toi");
  const chip = w.locator("button[aria-label^='Thu chi']:visible");
  ok("Người làm: có ô Thu chi", await seen(chip));
  await chip.first().click();
  ok("Mở bảng thu chi tháng này", await seen(w.getByRole("dialog", { name: /Thu chi tháng/ })));
  await add(w, "thu", "Tiền công ngoài app", "400", "phụ hồ");
  await add(w, "chi", "Xăng xe", "50");
  await w.locator("[data-testid=ledger-sum]:visible", { hasText: "50 ngàn" }).waitFor().catch(() => {});
  const s1 = await sumText(w);
  ok("Lời = thu − chi (tự ghi)", s1.includes("Lời") && s1.includes("− 50"), s1);
  ok("Lưu vào DB", sql(`select string_agg(dir||':'||kind||':'||amount, ',' order by dir) from money_entries where owner_id='${W}'`) === "chi:xang:50000,thu:cong_ngoai:400000");
  ok("Loại khoản theo vai người làm", (await w.getByRole("dialog").filter({ visible: true }).getByRole("button", { name: "Ăn uống" }).count()) === 1);
  await w.getByRole("dialog").filter({ visible: true }).getByRole("button", { name: /Xoá ⛽|Xoá Xăng xe/ }).click();
  await w.waitForFunction(() => !document.querySelector("[data-testid=ledger-entries]")?.textContent?.includes("Xăng xe"));
  ok("Xoá khoản", sql(`select count(*) from money_entries where owner_id='${W}'`) === "1");
  await w.getByRole("button", { name: "Đóng" }).filter({ visible: true }).click();
  await w.reload();
  ok("Ô hiện lời tháng này", (await w.locator("button[aria-label^='Thu chi']:visible").first().innerText()).includes("Lời"));
  await w.context().close();

  // 2. Thương lái: ô rộng ở Đơn của tôi, chi mua hàng tự cộng
  const p = await session("0900000002");
  await p.goto(BASE + "/cho/cua-toi");
  const wide = p.locator("[data-testid=market-money] button:visible");
  ok("Thương lái: ô Thu chi tháng ở Đơn của tôi", (await wide.first().innerText()).includes("Thu chi tháng"));
  await wide.first().click();
  ok("Loại khoản theo vai thương lái", await seen(p.getByRole("dialog").filter({ visible: true }).getByRole("button", { name: "Bốc xếp" })));
  await add(p, "thu", "Bán lại hàng", "2tr");
  await add(p, "chi", "Xe chở", "300");
  await p.locator("[data-testid=ledger-sum]:visible", { hasText: "2 triệu" }).waitFor().catch(() => {});
  const s2 = await sumText(p);
  ok("Thương lái: bán lại 2 triệu cộng vào thu, chi gồm cả đơn mua", s2.includes("Thu 2 triệu") && /Chi − [0-9]/.test(s2), s2);
  ok("Số tiền sai thì báo", await (async () => {
    const d = p.getByRole("dialog").filter({ visible: true });
    await d.getByRole("button", { name: "Bao bì, thùng" }).click();
    await d.locator("input[name=amount]").fill("abc");
    await d.getByRole("button", { name: "Lưu khoản chi" }).click();
    return seen(d.getByText("Số tiền chưa đúng"));
  })());
  await p.context().close();
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Lỗi", false, e.message.split("\n")[0]);
}
await b.close();
sql(`delete from money_entries where owner_id in ('${W}','${B}')`);
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
