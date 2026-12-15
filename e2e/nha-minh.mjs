// Con em xa / Nhà mình: ba mẹ mời con qua link, con xem ruộng (chỉ xem / được sửa), góp tiền ghi thu chi,
// con mở trang "Đặt hàng nhà mình" công khai (có hành trình ruộng), người ngoài đặt không cần đăng nhập, gom đơn, gửi xe.
// Cần .env.local có CRON_SECRET=test-cron-secret (nhắc con khi ruộng sắp thu).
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
const anon = (q) => sql(`set role anon; ${q}`).split("\n").pop();

const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const F = id("84912345678"); // ba mẹ, chủ ruộng
const W = id("84987654321"); // con đi làm xa
const E = id("84900000001"); // người ngoài
const clean = () =>
  sql(`delete from family_shops where owner_id in ('${F}','${W}');
       delete from family_links where parent_id='${F}' or child_id='${W}';
       delete from family_invites where parent_id='${F}';
       delete from money_entries where kind='gop_nha' and owner_id in ('${F}','${W}');
       delete from notifications where kind='family';
       delete from plots where owner_id='${F}' and name='E2E Ruộng nhà';`);
clean();
const PLOT = sql(`insert into plots (owner_id, name, crop, area, area_unit, start_date, harvest_date, done_tasks)
  values ('${F}', 'E2E Ruộng nhà', 'lua', 3, 'cong', (now() at time zone 'Asia/Ho_Chi_Minh')::date - 85, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 5, '{}') returning id`).split("\n").pop();

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
async function ctx() {
  const c = await b.newContext({ ...devices["Pixel 7"] });
  c.setDefaultTimeout(10000);
  await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (r) => r.abort());
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  return p;
}
async function login(p, phone) {
  await p.goto(BASE + "/dang-nhap");
  await p.locator("#phone:visible").fill(phone);
  await p.locator("input[name=agree]:visible").check();
  await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/trang-chu|chon-vai-tro|ho-so/);
}
const vis = (p, s, o) => p.locator(`${s}:visible`, o);

try {
  // 1. Ba mẹ tạo link mời
  const pf = await ctx();
  await login(pf, "0912345678");
  await pf.goto(BASE + "/cua-toi");
  ok("Của tôi có thẻ Nhà mình", await vis(pf, "[data-testid=family-card]").waitFor().then(() => true, () => false));
  await pf.goto(BASE + "/nha-minh");
  ok("Chưa có con: 0/6", (await vis(pf, "[data-testid=my-children] h2").innerText()).includes("0/6"));
  await vis(pf, "button", { hasText: "Tạo link mời" }).click();
  const link = await vis(pf, "[data-testid=invite-link]").innerText();
  const code = link.split("/").pop();
  ok("Link mời /nha/moi/<10 ký tự>", /^\/nha\/moi\/[a-z0-9]{10}$/.test(link), link);
  await pf.reload();
  ok("Tạo lại vẫn dùng link cũ", (await vis(pf, "[data-testid=invite-link]").innerText()) === link);

  // 2. Con bấm link khi chưa đăng nhập → đăng nhập → trang chủ nhắc lời mời → đồng ý
  const pw = await ctx();
  await pw.goto(BASE + link);
  await pw.waitForURL(/dang-nhap/);
  ok("Chưa đăng nhập thì sang trang đăng nhập", true);
  await login(pw, "0987654321");
  await pw.goto(BASE + "/trang-chu");
  await vis(pw, "[data-testid=family-invite-banner]").click();
  await pw.waitForURL(/nha-minh\/vao/);
  await vis(pw, "button", { hasText: "Đồng ý vào Nhà mình" }).click();
  await pw.waitForURL(/nha-minh\?vao=1/);
  ok("Con vào Nhà mình", sql(`select can_edit from family_links where parent_id='${F}' and child_id='${W}'`) === "f");
  ok("Mặc định chỉ xem", true);
  ok("Ba mẹ được báo", sql(`select count(*) from notifications where user_id='${F}' and kind='family'`) === "1");
  await pw.goto(BASE + "/trang-chu");
  ok("Vào rồi thì hết nhắc lời mời", (await vis(pw, "[data-testid=family-invite-banner]").count()) === 0);
  await pf.goto(BASE + `/nha-minh/vao?ma=${code}`);
  await vis(pf, "button", { hasText: "Đồng ý vào Nhà mình" }).click();
  ok("Ba mẹ bấm link của mình thì báo", await vis(pf, "[role=alert]", { hasText: "link mời của chính bạn" }).waitFor().then(() => true, () => false));

  // 3. Con xem ruộng (chỉ xem)
  await pw.goto(BASE + "/nha-minh");
  await vis(pw, "[data-testid=my-homes] a").click();
  await pw.waitForURL(new RegExp(`/nha-minh/${F}`));
  ok("Thấy thửa của ba mẹ", await vis(pw, "[data-testid=family-plot]", { hasText: "E2E Ruộng nhà" }).waitFor().then(() => true, () => false));
  ok("Còn 5 ngày thu", (await vis(pw, "[data-testid=family-plot]", { hasText: "E2E Ruộng nhà" }).innerText()).includes("5 ngày"));
  ok("Chỉ xem: chưa có nút tick, chưa ghi chi giùm", (await vis(pw, "button[aria-label^='Đã làm']").count()) === 0 && (await vis(pw, "form[aria-label='Ghi chi giùm']").count()) === 0);
  ok("Con đọc được thửa nhà (RLS)", as(W, `select count(*) from plots where id='${PLOT}';`) === "1");
  ok("Người ngoài không đọc được", as(E, `select count(*) from plots where id='${PLOT}';`) === "0");
  ok("Chỉ xem thì không tick được (RPC)", as(W, `select family_tick_task('${PLOT}', 'x', true);`) === "not_allowed");

  // 4. Ba mẹ cho sửa → con tick việc, ghi chi giùm
  await pf.goto(BASE + "/nha-minh");
  await vis(pf, "[data-testid=child]", { hasText: "" }).getByRole("button", { name: "Cho sửa" }).click();
  await vis(pf, "[data-testid=child]").getByRole("button", { name: "Tắt" }).waitFor();
  ok("Ba mẹ bật Cho sửa", sql(`select can_edit from family_links where parent_id='${F}' and child_id='${W}'`) === "t");
  await pw.reload();
  const tick = vis(pw, "[data-testid=family-plot]", { hasText: "E2E Ruộng nhà" }).locator("button[aria-label^='Đã làm']").first();
  const hasTick = (await tick.count()) > 0;
  ok("Được sửa: có nút tick việc", hasTick);
  if (hasTick) {
    const before = sql(`select cardinality(done_tasks) from plots where id='${PLOT}'`);
    await tick.click();
    for (let i = 0; i < 20 && sql(`select cardinality(done_tasks) from plots where id='${PLOT}'`) === before; i++) await pw.waitForTimeout(250);
    ok("Tick xong ghi vào thửa", Number(sql(`select cardinality(done_tasks) from plots where id='${PLOT}'`)) === Number(before) + 1);
  }
  const cf = vis(pw, "form[aria-label='Ghi chi giùm']");
  await cf.locator("select[name=plot]").selectOption({ label: "E2E Ruộng nhà" });
  await cf.locator("input[name=amount]").fill("350");
  await cf.locator("input[name=note]").fill("Mua phân giùm");
  await cf.getByRole("button", { name: "Ghi chi" }).click();
  await vis(pw, "[role=status]", { hasText: "Đã ghi khoản chi" }).waitFor();
  ok("Chi giùm 350 = 350.000đ vào thửa", sql(`select amount from plot_costs where plot_id='${PLOT}' and note like 'Mua phân giùm%'`) === "350000");

  // 5. Góp tiền
  const gf = vis(pw, "form[aria-label='Góp tiền cho nhà']");
  await gf.locator("input[name=amount]").fill("2tr");
  await gf.locator("input[name=note]").fill("Thuê máy gặt");
  await gf.getByRole("button", { name: "Ghi lại và báo ba mẹ" }).click();
  await vis(pw, "[role=status]", { hasText: "2.000.000đ" }).waitFor();
  ok("Sổ ba mẹ có khoản thu góp", sql(`select amount from money_entries where owner_id='${F}' and kind='gop_nha' and dir='thu'`) === "2000000");
  ok("Sổ con có khoản chi", sql(`select amount from money_entries where owner_id='${W}' and kind='gop_nha' and dir='chi'`) === "2000000");
  await pf.goto(BASE + "/nha-minh");
  ok("Ba mẹ thấy con góp", (await vis(pf, "[data-testid=gifts]").innerText()).includes("Thuê máy gặt"));

  // 6. Con mở trang đặt hàng nhà mình
  await pw.goto(BASE + "/nha-minh/dat-hang");
  ok("Thửa nhà hiện để chọn", await vis(pw, "[data-testid=shop-plot]", { hasText: "E2E Ruộng nhà" }).waitFor().then(() => true, () => false));
  const sp = vis(pw, "[data-testid=shop-plot]", { hasText: "E2E Ruộng nhà" });
  for (const c of await vis(pw, "[data-testid=shop-plot] input[type=checkbox]").all()) await c.uncheck();
  await sp.locator("input[type=checkbox]").check();
  await sp.locator("input[name^=price_]").fill("28");
  await vis(pw, "input[aria-label='Món khác 1']").fill("Trứng vịt");
  await vis(pw, "input[aria-label='Đơn vị món khác 1']").fill("chục");
  await vis(pw, "input[aria-label='Giá món khác 1']").fill("35");
  await vis(pw, "input[aria-label='Của ai, món khác 1']").fill("cô Năm");
  await vis(pw, "button", { hasText: "Mở trang đặt hàng" }).click();
  await pw.waitForURL(/nha-minh\/don\?id=.*moi=1/).catch(async () => {
    throw new Error("Mở trang: " + (await pw.locator("[role=alert]").allInnerTexts()).join("|"));
  });
  const shopPath = await vis(pw, "[data-testid=shop-link]").innerText();
  ok("Trang đặt hàng /nha/<8 ký tự>", /^\/nha\/[a-z0-9]{8}$/.test(shopPath), shopPath);
  const SHOP = sql(`select id from family_shops where owner_id='${W}' and status='open'`);
  ok("Món từ ruộng gắn thửa", sql(`select count(*) from family_shop_items where shop_id='${SHOP}' and plot_id='${PLOT}' and price=28000`) === "1");

  // 7. Người ngoài đặt, không đăng nhập
  const pa = await ctx();
  await pa.goto(BASE + shopPath);
  ok("Mở trang không cần đăng nhập", pa.url().endsWith(shopPath));
  ok("2 món", (await vis(pa, "[data-testid=shop-item]").count()) === 2);
  const j = vis(pa, "[data-testid=journey]");
  await j.locator("summary").click();
  ok("Có hành trình ruộng (gieo → thu)", (await j.innerText()).includes("Gieo trồng") && (await j.innerText()).includes("Dự kiến thu hoạch"));
  ok("Không lộ tên thửa", !(await pa.locator("body").innerText()).includes("E2E Ruộng nhà"));
  const lua = vis(pa, "[data-testid=shop-item]", { hasText: "28.000đ" });
  await lua.getByRole("button", { name: /^Thêm/ }).click();
  await lua.getByRole("button", { name: /^Thêm/ }).click();
  await vis(pa, "[data-testid=shop-item]", { hasText: "Trứng vịt" }).getByRole("button", { name: /^Thêm/ }).click();
  ok("Tổng 2×28.000 + 35.000", (await vis(pa, "[data-testid=order-total]").innerText()) === "91.000đ");
  await vis(pa, "input[name=name]").fill("Chị Thảo");
  await vis(pa, "input[name=phone]").fill("123");
  await vis(pa, "button", { hasText: "Đặt hàng" }).click();
  ok("Số sai thì báo", await vis(pa, "[role=alert]", { hasText: "Số điện thoại chưa đúng" }).waitFor().then(() => true, () => false));
  await vis(pa, "input[name=phone]").fill("0911 222 333");
  await vis(pa, "button", { hasText: "Đặt hàng" }).click();
  await vis(pa, "[data-testid=order-ok]").waitFor();
  ok("Đơn lưu đúng tổng + số", sql(`select total || '|' || buyer_phone from family_orders where shop_id='${SHOP}'`) === "91000|0911222333");
  ok("Con được báo có đơn", sql(`select count(*) from notifications where user_id='${W}' and kind='family' and title like '%Chị Thảo%'`) === "1");
  const code8 = shopPath.split("/").pop();
  const item = sql(`select id from family_shop_items where shop_id='${SHOP}' and plot_id is null`);
  const line = `'[{"item":"${item}","qty":1}]'::jsonb`;
  anon(`select place_family_order('${code8}', 'Chị Thảo', '0911222333', ${line});`);
  anon(`select place_family_order('${code8}', 'Chị Thảo', '0911222333', ${line});`);
  ok("Mỗi số tối đa 3 đơn", anon(`select place_family_order('${code8}', 'Chị Thảo', '0911222333', ${line});`) === "too_many");
  ok("Giá do máy chủ tính, không tin client", anon(`select place_family_order('${code8}', 'Anh Bảy', '0911222444', '[{"item":"${item}","qty":1,"price":1}]'::jsonb);`) === "ok" && sql(`select total from family_orders where buyer_phone='0911222444'`) === "35000");
  ok("Số lượng >100 bị chặn", anon(`select place_family_order('${code8}', 'Anh Tám', '0911222555', '[{"item":"${item}","qty":101}]'::jsonb);`) === "bad");
  ok("Người ngoài không đọc được đơn", anon(`select count(*) from family_orders;`) === "0" && as(E, `select count(*) from family_orders where shop_id='${SHOP}';`) === "0");

  // 8. Con gom đơn, đánh dấu đã chuyển; ba mẹ thấy và báo đã gửi xe
  await pw.goto(BASE + `/nha-minh/don?id=${SHOP}`);
  ok("Gom 4 đơn", (await vis(pw, "[data-testid=shop-order]").count()) === 4);
  ok("Cộng theo món: Trứng vịt 4 chục", (await vis(pw, "[data-testid=shop-totals]").innerText()).includes("4 chục"));
  await vis(pw, "[data-testid=shop-order]").first().getByRole("button", { name: "Đánh dấu đã chuyển" }).click();
  await vis(pw, "[data-testid=shop-order]").first().getByRole("button", { name: "✓ Đã chuyển khoản" }).waitFor();
  ok("Đánh dấu đã chuyển khoản", sql(`select count(*) from family_orders where shop_id='${SHOP}' and paid`) === "1");
  ok("Ba mẹ không đánh dấu được (chỉ người bán)", as(F, `select family_order_paid((select id from family_orders where shop_id='${SHOP}' and not paid limit 1), true); select count(*) from family_orders where shop_id='${SHOP}' and paid;`) === "1");
  await pf.goto(BASE + "/nha-minh");
  await vis(pf, "[data-testid=shops] button", { hasText: "Đã gửi xe" }).click();
  await pf.waitForTimeout(800);
  ok("Ba mẹ báo đã gửi xe", sql(`select status from family_shops where id='${SHOP}'`) === "sent");
  ok("Con được báo gửi xe", sql(`select count(*) from notifications where user_id='${W}' and kind='family' and title like '%gửi xe%'`) === "1");
  await pa.reload();
  ok("Trang công khai hết nhận đơn", (await vis(pa, "button", { hasText: "Đặt hàng" }).count()) === 0 && (await pa.locator("body").innerText()).includes("Đã gửi xe"));
  ok("Gửi xe rồi thì RPC từ chối", anon(`select place_family_order('${code8}', 'Cô Ba', '0911222666', ${line});`) === "closed");

  // 9. Nhắc con khi ruộng nhà sắp thu
  sql(`delete from notifications where user_id='${W}' and dedupe like 'fam-%'`);
  const r = await fetch(BASE + "/api/cron/hang-ngay", { headers: { authorization: `Bearer ${CRON}` } });
  ok("Cron chạy", r.ok, String(r.status));
  ok("Con được nhắc ruộng nhà sắp thu", sql(`select count(*) from notifications where user_id='${W}' and dedupe like 'fam-harvest:${PLOT}:%'`) === "1");
  await fetch(BASE + "/api/cron/hang-ngay", { headers: { authorization: `Bearer ${CRON}` } });
  ok("Chạy lại không nhắc trùng", sql(`select count(*) from notifications where user_id='${W}' and dedupe like 'fam-harvest:${PLOT}:%'`) === "1");

  // 10. Con rời Nhà mình → hết xem
  await pw.goto(BASE + "/nha-minh");
  await vis(pw, "button", { hasText: "Rời Nhà mình của" }).click();
  await pw.waitForTimeout(800);
  ok("Rời Nhà mình", sql(`select count(*) from family_links where parent_id='${F}' and child_id='${W}'`) === "0");
  const res = await pw.goto(BASE + `/nha-minh/${F}`);
  await vis(pw, "h1", { hasText: "Không tìm thấy" }).waitFor().catch(() => {});
  ok("Rời rồi không xem được ruộng", res.status() === 404 || (await vis(pw, "h1", { hasText: "Không tìm thấy" }).count()) === 1);
  ok("Rời rồi không đọc thửa (RLS)", as(W, `select count(*) from plots where id='${PLOT}';`) === "0");
} catch (e) {
  ok("Lỗi bất ngờ", false, e.message.split("\n")[0]);
} finally {
  await b.close();
  clean();
  sql(`delete from plot_costs where note like 'Mua phân giùm%'`);
}
ok("Không lỗi JS", errs.length === 0, errs.slice(0, 2).join(" | "));
console.log(R.join("\n"));
const failed = R.filter((x) => x.startsWith("FAIL")).length;
console.log(`\n${R.length - failed}/${R.length} passed`);
process.exit(failed ? 1 : 0);
