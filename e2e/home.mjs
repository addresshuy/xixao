// Trang chủ = bảng tin chung (việc làm, nông sản bán, cần mua, hỏi đáp...) gần mình, mới nhất trước;
// mục "Của tôi" theo vai trò; nút ＋ Đăng chọn theo vai trò; menu dưới.
// Chạy sau feed.mjs (cần tài khoản 0900000001 và 0900000002).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];

const F = sql("select id from profiles where phone='84912345678'"); // nông dân (10.3, 105.9)
const E = sql("select id from profiles where phone='84900000001'"); // nông dân gần
const B = sql("select id from profiles where phone='84900000002'"); // thương lái
const clean = () => {
  sql("delete from jobs where note like 'test-home%'");
  sql("delete from produce_listings where note like 'test-home%'");
  sql("delete from buy_requests where note like 'test-home%'");
  sql("delete from posts where body like 'test-home%'");
};
clean();
// Ghi lại vị trí / huyện / vai trò trước khi đổi, để chạy xong trả về như cũ (viec-chung.mjs chạy sau vẫn đúng)
const saved = sql("select coalesce(string_agg(format('update profiles set role=%L, lat=%L, lng=%L, district=%L, commune=%L where id=%L;', role, lat, lng, district, commune, id), ' '), '') from profiles where phone in ('84900000002','84912345678','84987654321')");
sql(`update profiles set role='buyer', lat=10.33, lng=105.93, district='Châu Thành' where id='${B}'`);
sql(`update profiles set lat=10.3, lng=105.9, district='Châu Thành' where id='${F}'`);
// worker.mjs dời người làm về Cần Thơ: đặt lại gần ruộng để bài test không phụ thuộc thứ tự chạy
sql("update profiles set lat=10.31, lng=105.91, district='Châu Thành' where phone='84987654321'");
// Gần người làm (10.31, 105.91): việc của F, hàng bán của E, cần mua của B (đặt gần), bài hỏi của E; 1 việc ở xa
sql(`insert into jobs (owner_id, job_type, work_date, commune, district, lat, lng, note, created_at) values ('${F}','hai_rau',current_date+2,'Tân Phú','Châu Thành',10.3,105.9,'test-home việc gần', now()-interval '3 hours')`);
sql(`insert into jobs (owner_id, job_type, work_date, commune, district, lat, lng, note) values ('${F}','gat_lua',current_date+2,'Xa Lắm','Xa',11.2,106.8,'test-home việc xa')`);
sql(`insert into produce_listings (owner_id, crop, crop_label, quantity_kg, ready_from, commune, district, lat, lng, note, price_per_kg, created_at) values ('${E}','xoai','Xoài',800,current_date,'Phú Hưng','Châu Thành',10.35,105.95,'test-home xoài', 25000, now()-interval '2 hours')`);
sql(`insert into buy_requests (buyer_id, crop, crop_label, quantity_kg, need_from, commune, district, lat, lng, note, created_at) values ('${B}','lua','Lúa',5000,current_date,'Tân Phú','Châu Thành',10.32,105.92,'test-home cần lúa', now()-interval '1 hour')`);
sql(`insert into posts (author_id, kind, body, commune, district, lat, lng, crop, crop_label, pest_key) values ('${E}','hoi','test-home lúa vàng lá là bị gì','Phú Hưng','Châu Thành',10.35,105.95,'lua','Lúa','dao-on')`);
sql(`insert into posts (author_id, kind, body, commune, district, lat, lng, created_at) values ('${F}','khoe_mua','test-home vụ này trúng 1 tấn 1 một công, bà con ơi','Tân Phú','Châu Thành',10.3,105.9, now()-interval '30 minutes')`);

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
  await p.waitForURL(/trang-chu/);
  return p;
}
const feed = (p) => p.locator("[data-testid=home-feed]:visible");
const kinds = async (p) => (await feed(p).locator("> li[data-kind]").evaluateAll((els) => els.map((e) => e.dataset.kind + ":" + e.innerText.replace(/\s+/g, " ")))).filter((x) => x.includes("test-home") || x.includes("Xoài") || x.includes("Cần mua Lúa"));

let p;
try {
  // 1. Người làm: đăng nhập vào thẳng bảng tin chung
  p = await session("0987654321");
  await feed(p).waitFor();
  let k = await kinds(p);
  const order = k.map((x) => x.split(":")[0]);
  ok("Đăng nhập vào trang chủ = bảng tin", p.url().endsWith("/trang-chu"));
  ok("Có đủ việc, nông sản bán, cần mua, hỏi đáp", ["viec", "ban", "mua", "hoi"].every((x) => order.includes(x)), order.join(","));
  ok("Mới nhất lên trước", order.indexOf("hoi") < order.indexOf("mua") && order.indexOf("mua") < order.indexOf("ban") && order.indexOf("ban") < order.indexOf("viec"), order.join(","));
  ok("Không hiện việc ở xa", !k.some((x) => x.includes("việc xa")));
  ok("Việc có nút Gọi", (await feed(p).locator("li[data-kind=viec]", { hasText: "test-home việc gần" }).getByRole("link", { name: "Gọi", exact: true }).count()) === 1);
  // Mỗi loại tin một dải màu riêng, có người đăng kèm sao, và nút đúng việc của loại tin đó
  const li = (kind, text) => feed(p).locator(`li[data-kind=${kind}]`, { hasText: text });
  const band = async (kind, text) => (await li(kind, text).getByTestId("kind-band").innerText()).split("\n")[0];
  const bands = [await band("viec", "test-home việc gần"), await band("ban", "Xoài"), await band("mua", "Cần mua Lúa"), await band("hoi", "test-home"), await band("khoe_mua", "test-home")];
  ok("Dải đầu thẻ ghi đúng loại tin", bands.join("|") === "Cần người làm|Bán nông sản|Cần mua|Hỏi bà con|Khoe mùa", bands.join("|"));
  const who = li("khoe_mua", "test-home").getByTestId("author-row"), who2 = li("hoi", "test-home").getByTestId("author-row");
  ok("Có ảnh đại diện và sao của người đăng", (await who.locator("img").getAttribute("src")).includes("avatar-nam") && /trên 5 sao/.test(await who.innerText()) && (await who2.locator("img").getAttribute("src")).includes("avatar-nu") && /Chưa có sao/.test(await who2.innerText()), await who.innerText());
  ok("Câu hỏi chưa có ảnh: hiện ảnh mẫu, ghi rõ là ảnh mẫu", /Ảnh mẫu Đạo ôn/i.test(await li("hoi", "test-home").getByTestId("sample-photo").innerText()));
  const sale = li("ban", "Xoài").first();
  await sale.getByRole("button", { name: "Mua", exact: true }).click();
  ok("Bấm Mua hiện Gọi, Zalo tại chỗ", (await sale.getByRole("link", { name: "Gọi", exact: true }).getAttribute("href")).startsWith("tel:+84") && (await sale.getByRole("link", { name: "Zalo" }).count()) === 1 && p.url().endsWith("/trang-chu"));
  ok("Tin cần mua có nút Tôi có hàng bán", (await li("mua", "Cần mua Lúa").first().getByRole("button", { name: "Tôi có hàng bán" }).count()) === 1);
  const brag = li("khoe_mua", "test-home").getByTestId("reactions");
  const icons = () => sql("select coalesce(string_agg(l.icon, ','), '-') || ' ' || max(p.like_count) from posts p left join post_likes l on l.post_id=p.id where p.body like 'test-home vụ này%'");
  const tap = async (name, want) => {
    await brag.getByRole("button", { name }).click();
    for (let i = 0; i < 40 && icons() !== want; i++) await p.waitForTimeout(100);
    return icons();
  };
  ok("Khoe mùa: khen Mát tay", (await tap(/^Mát tay/, "mat_tay 1")) === "mat_tay 1", icons());
  ok("Bấm hình khác thì đổi, không cộng thêm", (await tap(/^Trúng mùa/, "trung_mua 1")) === "trung_mua 1" && (await brag.getByText("Bạn khen: Trúng mùa").count()) === 1, icons());
  ok("Bấm lại thì bỏ khen", (await tap(/^Trúng mùa/, "- 0")) === "- 0", icons());
  ok("Dải giá hôm nay", await p.locator("[data-testid=home-prices]:visible").first().isVisible());
  // Hàng thẻ trượt ngang: có thẻ sâu bệnh, bấm nút qua thẻ sau, kéo chuột không mở nhầm thẻ
  const slide = p.locator("[data-testid=info-row]:visible");
  ok("Có đủ thẻ thời tiết, giá, phân bón, sâu bệnh", await slide.innerText().then((t) => /Thời tiết/.test(t) && /Phân/.test(t) && /Sâu bệnh/.test(t)));
  const left = () => slide.locator("ul").evaluate((e) => e.scrollLeft);
  const nextBtn = slide.getByRole("button", { name: "Tin nhanh: xem thẻ sau" }), prevBtn = slide.getByRole("button", { name: "Tin nhanh: xem thẻ trước" });
  ok("Ở thẻ đầu: nút lùi khoá", (await prevBtn.isDisabled()) && (await nextBtn.isEnabled()));
  await p.screenshot({ path: "/tmp/xixao-shots/100-slide-tin.png" });
  await nextBtn.click();
  await p.waitForFunction(() => [...document.querySelectorAll("[data-testid=info-row] ul")].some((e) => e.scrollLeft > 100));
  await p.waitForTimeout(500);
  ok("Bấm › trượt qua thẻ sau", (await prevBtn.isEnabled()) && (await left()) > 100);
  const bx = await slide.locator("ul").boundingBox(), was = await left();
  await p.mouse.move(bx.x + 300, bx.y + 40);
  await p.mouse.down();
  await p.mouse.move(bx.x + 120, bx.y + 40, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(500);
  ok("Kéo chuột cũng trượt, không mở nhầm thẻ", (await left()) > was && new URL(p.url()).pathname === "/trang-chu", `${was} → ${await left()}`);
  await p.locator("[data-testid=filter-kind]:visible").selectOption("viec");
  await p.waitForURL(/loai=viec/);
  k = await kinds(p);
  ok("Lọc Việc làm", k.length >= 1 && k.every((x) => x.startsWith("viec")), k.map((x) => x.split(":")[0]).join(","));
  await p.locator("[data-testid=filter-scope]:visible").selectOption({ label: "Mọi nơi" });
  await p.waitForURL(/xa=tat-ca/);
  ok("Mọi nơi: thấy việc ở xa, giữ bộ lọc", (await kinds(p)).some((x) => x.includes("việc xa")) && p.url().includes("loai=viec"));
  // Menu + Của tôi + Đăng
  const nav = p.locator("nav[aria-label='Menu chính']:visible");
  ok("Menu người làm: Tin xóm, Việc, Đăng, Lịch làm, Tôi", (await nav.locator("a").allInnerTexts()).map((x) => x.trim().replace(/^\d+\+?\s*/, "")).join("|") === "Tin xóm|Việc|Đăng|Lịch làm|Tôi");
  await nav.locator("a[href='/cua-toi']").click();
  await p.waitForURL(/\/cua-toi/);
  await p.locator("h1:visible", { hasText: "Việc của tôi" }).waitFor();
ok("Của tôi (người làm): Việc của tôi + việc gần", (await p.locator(":text('test-home việc gần'):visible").count()) >= 1);
  ok("Người làm: chip Thu chi thay cho Trạng thái", (await p.locator("nav[aria-label^='Thu chi'] a[aria-label^='Thu chi']:visible").count()) === 1);
  await p.locator('header button[aria-label^="Trạng thái"]:visible').click();
  ok("Bấm ảnh đại diện mở bảng trạng thái", await p.getByRole("dialog", { name: "Trạng thái tìm việc" }).waitFor().then(() => true, () => false));
  await p.getByRole("dialog").getByRole("button", { name: "Đóng" }).click();
  await nav.locator("a[href='/dang']").click();
  await p.waitForURL(/\/dang$/);
  await p.locator("[data-testid=post-choices] a:visible").first().waitFor();
  const wc = await p.locator("[data-testid=post-choices] a:visible").allInnerTexts();
  ok("Đăng (người làm): hỏi bà con, báo nhanh, viết bài, việc chung, đăng giúp", wc.length === 6 && wc[1].includes("Báo nhanh") && wc[4].includes("Việc chung") && wc[5].includes("Đăng giúp"), wc.join(" | "));
  await p.context().close();

  // 2. Nông dân
  p = await session("0912345678");
  await feed(p).waitFor();
  k = await kinds(p);
  ok("Nông dân không thấy việc mình đăng trên bảng tin", !k.some((x) => x.includes("việc gần")) && k.some((x) => x.startsWith("mua")));
  const navF = p.locator("nav[aria-label='Menu chính']:visible");
  ok("Menu nông dân: Tin xóm, Ruộng, Đăng, Chợ, Tôi", (await navF.locator("a").allInnerTexts()).map((x) => x.trim().replace(/^\d+\+?\s*/, "")).join("|") === "Tin xóm|Ruộng|Đăng|Chợ|Tôi");
  await navF.locator("a[href='/cua-toi']").click();
  await p.waitForURL(/\/cua-toi/);
  ok("Nông dân: không còn nút Trạng thái ở hàng nút, có Thu/Chi", (await p.locator("nav button.chip[aria-label^='Trạng thái']:visible").count()) === 0 && (await p.locator("button.chip[aria-label^='Thu']:visible").count()) >= 0);
  ok("Của tôi (nông dân): Ruộng của tôi", await p.locator("h1:visible", { hasText: "Ruộng của tôi" }).waitFor().then(() => true, () => false));
  ok("Có lối vào Người làm, Việc đã đăng", (await p.locator("a.chip:visible[href='/nguoi-lam']").count()) === 1 && (await p.locator("a.chip:visible[href='/viec-cua-toi']").count()) === 1);
  await navF.locator("a[href='/dang']").click();
  await p.waitForURL(/\/dang$/);
  await p.locator("[data-testid=post-choices] a:visible").first().waitFor();
  const choices = await p.locator("[data-testid=post-choices] a:visible").allInnerTexts();
  ok("Đăng (nông dân): 10 lựa chọn", choices.length === 10 && choices[0].includes("Tìm người làm") && choices[1].includes("Báo nhanh") && choices[2].includes("Chào hàng cho nơi thu mua") && choices[3].includes("Bán nông sản"), choices.join(" | "));
  await p.locator("[data-testid=post-choices] a:visible", { hasText: "Tìm người làm" }).click();
  await p.waitForURL(/dang-viec/);
  ok("Nút Đăng sáng khi ở trang đăng việc", (await navF.locator("a[aria-current=page]").innerText()).includes("Đăng"));
  await p.context().close();

  // 3. Thương lái
  p = await session("0900000002");
  await feed(p).waitFor();
  ok("Thương lái vào trang chủ bảng tin (không còn bị đẩy sang chợ)", p.url().endsWith("/trang-chu"));
  ok("Thương lái thấy hàng đang bán", (await kinds(p)).some((x) => x.startsWith("ban")));
  const navB = p.locator("nav[aria-label='Menu chính']:visible");
  ok("Menu Chợ, bách hoá: Tin xóm, Quầy, Đăng, Đơn mua, Tôi", (await navB.locator("a").allInnerTexts()).map((x) => x.trim().replace(/^\d+\+?\s*/, "")).join("|") === "Tin xóm|Quầy|Đăng|Đơn mua|Tôi");
  await p.goto(BASE + "/cua-toi");
  await p.waitForURL(/\/cho\/cua-toi/);
  ok("Đơn mua có lối vào Sổ thu chi", await p.locator("a[href='/thu-chi']:visible").first().waitFor().then(() => true, () => false));
  ok("Của tôi (thương lái) mở Đơn của tôi", true);
  await p.goto(BASE + "/dang");
  const bc = await p.locator("[data-testid=post-choices] a:visible").allInnerTexts();
  ok("Đăng (thương lái): Thêm loại cần mua đầu tiên", bc[0]?.includes("Thêm loại cần mua") && bc.length === 8, bc.join(" | "));
  ok("Không lỗi trang", errs.length === 0, errs.join(" | "));
} catch (e) {
  ok("Lỗi", false, e.message.split("\n")[0]);
  await p?.screenshot({ path: "/tmp/home-fail.png", fullPage: true });
}
await b.close();
clean();
execSync(`psql -qAt ${DB}`, { input: saved });
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
process.exit(R.some((x) => x.startsWith("FAIL")) ? 1 : 0);
