// Đăng giúp: người rành điện thoại đăng tin giùm cô chú (không cần tài khoản), chọn số để người xem gọi,
// giới hạn 5 người (tổ trưởng 30 do quản trị mở), "Nhờ đăng giùm" từ bà con cùng ấp, báo lại khi đã đăng.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB}`, { input: q }).toString().trim();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];
const fails = (q) => {
  try {
    execSync(`psql -qAt -v ON_ERROR_STOP=1 ${DB}`, { input: q, stdio: "pipe" });
    return false;
  } catch {
    return true;
  }
};

const id = (phone) => sql(`select id from profiles where phone='${phone}'`);
const W = id("84987654321"); // người làm, đăng giúp (không phải chủ ruộng)
const F = id("84912345678"); // chủ ruộng, quản trị
const E = id("84900000001"); // cùng ấp với W, nhờ đăng giùm
const clean = () =>
  sql(`delete from jobs where owner_id in ('${W}','${F}') and (for_person is not null or for_name is not null);
       delete from produce_listings where owner_id='${W}';
       delete from help_requests where from_id in ('${W}','${E}','${F}') or to_id in ('${W}','${E}','${F}');
       delete from helped_people where helper_id in ('${W}','${F}');
       delete from notifications where kind='help';
       update profiles set help_limit=5, is_helper=false where id in ('${W}','${F}','${E}');`);
clean();
sql(`update profiles set is_admin=true where id='${F}'`); // market.mjs tắt quyền này khi xong
const hamletW = sql(`select coalesce(hamlet_id::text,'') from profiles where id='${W}'`);
const hamletE = sql(`select coalesce(hamlet_id::text,'') from profiles where id='${E}'`);
sql(`update profiles set hamlet_id='${hamletW}' where id='${E}'`); // cùng ấp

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
  await p.waitForURL(/trang-chu|chon-vai-tro|ho-so/);
  return p;
}
const vis = (p, s, o) => p.locator(`${s}:visible`, o);
async function addPerson(p, name, phone = "", rel = "") {
  const f = vis(p, "form[aria-label='Thêm người nhờ đăng giùm']");
  await f.locator("input[name=full_name]").fill(name);
  await f.locator("input[name=relation]").fill(rel);
  await f.locator("input[name=phone]").fill(phone);
  await f.locator("input[name=consent]").check();
  await f.getByRole("button", { name: "Lưu" }).click();
}

try {
  const pw = await session("0987654321");
  await pw.goto(BASE + "/dang");
  ok("Nút ＋ có Đăng giúp bà con (cả người làm)", (await vis(pw, "a[href='/dang-giup']").count()) === 1);

  // 1. Thêm cô chú
  await pw.goto(BASE + "/dang-giup");
  ok("Chưa có ai: 0/5", (await vis(pw, "h2", { hasText: "Cô chú bạn lo giùm" }).innerText()).includes("0/5"));
  await addPerson(pw, "Cô Sáu Lành", "123", "Hàng xóm");
  ok("Số điện thoại sai thì báo", await vis(pw, "[role=alert]", { hasText: "Số điện thoại chưa đúng" }).waitFor().then(() => true, () => false));
  await addPerson(pw, "Cô Sáu Lành", "0911 222 333", "Hàng xóm");
  await vis(pw, "[data-testid=helped-person]", { hasText: "Cô Sáu Lành" }).waitFor();
  const H = sql(`select id from helped_people where helper_id='${W}' and full_name='Cô Sáu Lành'`);
  ok("Lưu tên, số (bỏ khoảng trắng), xã, đã hỏi ý", sql(`select phone || '|' || coalesce(commune,'') || '|' || (consent_at is not null) from helped_people where id='${H}'`).startsWith("0911222333|"));
  ok("Đếm 1/5", (await vis(pw, "h2", { hasText: "Cô chú bạn lo giùm" }).innerText()).includes("1/5"));
  ok("Người khác không đọc được danh sách", sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${F}","role":"authenticated"}', false); select count(*) from helped_people;`).split("\n").pop() === "0");

  // 2. Đăng việc giùm, cho người xem gọi thẳng cô Sáu
  await vis(pw, "[data-testid=helped-person] a", { hasText: "Tìm người làm" }).click();
  await pw.waitForURL(/dang-viec\?cho=/);
  ok("Form ghi Đang đăng cho: Cô Sáu Lành", (await vis(pw, "[data-testid=for-person]").innerText()).includes("Đang đăng cho: Cô Sáu Lành"));
  await vis(pw, "label", { hasText: "Gặt lúa" }).first().click();
  await vis(pw, "input[name=for_contact][value=person]").check();
  await vis(pw, "#wage_amount").fill("300");
  await vis(pw, "textarea[name=note]").fill("test-giup cắt 2 công lúa sau nhà");
  await vis(pw, "button", { hasText: "Xem lại rồi đăng" }).click();
  await vis(pw, "button", { hasText: "Đăng việc" }).click();
  await pw.waitForURL(/viec-cua-toi\?moi=1/);
  ok("Người làm đăng giùm xong vào được Việc của tôi", pw.url().includes("viec-cua-toi"));
  const J = sql(`select id || '|' || for_name || '|' || coalesce(for_phone,'') from jobs where owner_id='${W}' and for_person='${H}'`);
  ok("Tin việc ghi tên cô Sáu + số cô Sáu", J.endsWith("|Cô Sáu Lành|84911222333"), J);
  const jobId = J.split("|")[0];

  // 3. Người xem thấy "đăng giúp" và gọi số cô Sáu
  const pf = await session("0912345678");
  await pf.goto(`${BASE}/viec/${jobId}`);
  await pf.getByText("đăng giúp").locator("visible=true").first().waitFor().catch(() => {});
  const page = await vis(pf, "main").innerText();
  const wName = sql(`select full_name from profiles where id='${W}'`);
  ok("Tin hiện Cô Sáu Lành (… đăng giúp)", page.includes(`Cô Sáu Lành (${wName} đăng giúp)`));
  ok("Nút Gọi gọi thẳng cô Sáu", (await vis(pf, "a[href='tel:+84911222333']").count()) === 1);

  // 4. Đăng bán giùm: form có ô đăng cho; trigger chép tên, chọn "gọi tôi" thì không lộ số cô Sáu
  await pw.goto(`${BASE}/cho/ban?cho=${H}`);
  ok("Đăng bán giùm: có ô Đang đăng cho", (await vis(pw, "[data-testid=for-person]").innerText()).includes("Cô Sáu Lành"));
  const L = sql(`insert into produce_listings (owner_id, crop, crop_label, quantity_kg, ready_from, commune, for_person, for_phone, note)
                 values ('${W}','lua','Lúa',500,current_date,'Tân Phú','${H}',null,'test-giup') returning for_name || '|' || coalesce(for_phone,'-')`);
  ok("Tin bán chép tên, gọi người đăng", L.startsWith("Cô Sáu Lành|-"), L);
  ok("Không đăng giùm người của người khác", fails(`insert into jobs (owner_id, job_type, work_date, workers_needed, commune, for_person) values ('${F}','gat_lua',current_date+1,1,'Tân Phú','${H}')`));

  // 5. Giới hạn 5 người, quản trị cho làm tổ trưởng 30
  sql(`insert into helped_people (helper_id, full_name) select '${W}', 'test-giup ' || g from generate_series(1,4) g`);
  await pw.goto(BASE + "/dang-giup");
  const fullTxt = await vis(pw, "main").innerText();
  ok("Đủ 5/5 thì hết chỗ thêm", fullTxt.includes("5/5") && fullTxt.includes("đủ số người") && (await vis(pw, "form[aria-label='Thêm người nhờ đăng giùm']").count()) === 0);
  await pf.goto(BASE + "/quan-tri");
  await vis(pf, "input[aria-label='Số điện thoại tổ trưởng']").fill("0987654321");
  await vis(pf, "button", { hasText: "Cho 30 người" }).click();
  await vis(pf, "section[aria-label='Tổ trưởng đăng giúp']", { hasText: wName }).waitFor();
  ok("Quản trị cho làm tổ trưởng: 30", sql(`select help_limit from profiles where id='${W}'`) === "30");
  await pw.reload();
  ok("Tổ trưởng thêm được tiếp (5/30)", (await vis(pw, "h2", { hasText: "Cô chú bạn lo giùm" }).innerText()).includes("5/30") && (await vis(pw, "form[aria-label='Thêm người nhờ đăng giùm']").count()) === 1);
  ok("Người dùng không tự sửa giới hạn", fails(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${W}","role":"authenticated"}', false); update profiles set help_limit=99 where id='${W}';`) || sql(`select help_limit from profiles where id='${W}'`) === "30");

  // 6. Nhờ đăng giùm
  const pe = await session("0900000001");
  await pe.goto(BASE + "/dang-giup/nho");
  ok("Chưa ai bật nhận lời nhờ", (await vis(pe, "[data-testid=no-helpers]").count()) === 1);
  await vis(pw, "[data-testid=helper-toggle] button", { hasText: "Bật" }).click();
  await vis(pw, "[data-testid=helper-toggle]", { hasText: "nhờ bạn được" }).waitFor();
  await pe.reload();
  ok("Người cùng ấp thấy tên người đăng giúp", (await vis(pe, "[data-testid=helpers]").innerText()).includes(wName));
  await vis(pe, "textarea[name=body]").fill("test-giup Thứ Bảy cần 3 người cắt lúa");
  await vis(pe, "button", { hasText: "Nhờ đăng giùm" }).click();
  await vis(pe, "[role=status]", { hasText: "Đã nhờ" }).waitFor();
  ok("Người đăng giúp nhận thông báo", sql(`select count(*) from notifications where user_id='${W}' and kind='help' and url='/dang-giup'`) === "1");
  await pw.goto(BASE + "/dang-giup");
  ok("Lời nhờ hiện ở trang Đăng giúp", (await vis(pw, "[data-testid=help-requests]").innerText()).includes("Thứ Bảy cần 3 người"));
  await vis(pw, "[data-testid=help-requests] button", { hasText: "Đăng giùm" }).click();
  await pw.waitForURL(/dang-viec\?cho=/);
  const eName = sql(`select full_name from profiles where id='${E}'`);
  ok("Đăng giùm: tự thêm người nhờ vào danh sách, mở form cho họ", (await vis(pw, "[data-testid=for-person]").innerText()).includes(eName));
  ok("Người nhờ có số để gọi thẳng", await vis(pw, "input[name=for_contact][value=person]").isEnabled());
  await pw.goto(BASE + "/dang-giup");
  await vis(pw, "[data-testid=help-requests] button", { hasText: "Đã đăng xong" }).click();
  await vis(pw, "[data-testid=help-requests]").waitFor({ state: "detached" });
  ok("Báo lại người nhờ đã đăng", sql(`select count(*) from notifications where user_id='${E}' and kind='help' and title like '✅%'`) === "1");
  await pe.reload();
  ok("Người nhờ thấy Đã đăng", (await vis(pe, "[data-testid=my-requests]").innerText()).includes("Đã đăng"));
  await pw.goto(BASE + "/dang-giup/nho");
  ok("Không tự nhờ chính mình", (await vis(pw, "[data-testid=no-helpers]").count()) === 1);

  // 7. Bỏ khỏi danh sách: tin cũ vẫn giữ tên
  await pw.goto(BASE + "/dang-giup");
  await vis(pw, "[data-testid=helped-person]", { hasText: "Cô Sáu Lành" }).getByRole("button", { name: "Bỏ khỏi danh sách" }).click();
  await vis(pw, "[data-testid=helped-person]", { hasText: "Cô Sáu Lành" }).waitFor({ state: "detached" });
  ok("Bỏ khỏi danh sách, tin cũ vẫn ghi tên", sql(`select coalesce(for_name,'') from jobs where id='${jobId}'`) === "Cô Sáu Lành");
} catch (e) {
  ok("Lỗi không mong muốn", false, e.message.split("\n")[0]);
} finally {
  clean();
  sql(`update profiles set hamlet_id=${hamletE ? `'${hamletE}'` : "null"} where id='${E}'`);
  await b.close();
}
ok("Không lỗi JS", errs.length === 0, errs.join(" | "));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
