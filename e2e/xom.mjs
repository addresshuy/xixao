// Kết nối xóm làng: chọn ấp (gõ tên mới, gộp tên trùng, link mời), trang ấp, tin "Trong ấp",
// tin đổi công (chỉ người cùng ấp thấy, chủ ruộng nhận được), việc xong tự ghi Sổ vần công, nhắc qua phụ,
// trả tiền thay công + xác nhận + Sổ thu chi, ghi tay + báo sai, nhóm vần công xoay vòng, bà con biết nhà.
// Dùng 0912345678 (Chú Tư, nông dân), 0987654321 (Anh Bảy, người làm), 0900000001 (Cô Năm, nông dân).
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt -v ON_ERROR_STOP=1 ${DB}`, { input: q, stdio: ["pipe", "pipe", "pipe"] }).toString().trim();
// Chạy SQL dưới quyền một người dùng (kiểm tra RLS, gọi hàm)
const asUser = (uid, q) =>
  sql(`begin; set local role authenticated; set local request.jwt.claims = '{"sub":"${uid}","role":"authenticated"}'; ${q}; commit;`)
    .split("\n")
    .filter((l) => l && !/^(BEGIN|SET|COMMIT)$/.test(l))
    .join("\n");
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
async function session(phone) {
  const c = await b.newContext({ ...devices["Pixel 7"] });
  // Chrome không đầu treo hộp thoại "mở ứng dụng gọi": chặn việc mở trình gọi, nút Gọi vẫn chạy như thường
  await c.addInitScript(() => addEventListener("click", (e) => e.target.closest?.("a[href^='tel:'], a[href*='zalo.me']") && e.preventDefault()));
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
const fails = (f) => {
  try {
    f();
    return false;
  } catch {
    return true;
  }
};
const text = async (p, s) => (await vis(p, s).first().innerText()).replace(/\s+/g, " ");

let F, W, E;
try {
  // 0. Ba tài khoản, cùng xã Long Hưng, chưa chọn ấp
  const pf = await session("0912345678");
  const pw = await session("0987654321");
  const pe = await session("0900000001");
  F = sql("select id from profiles where phone='84912345678'");
  W = sql("select id from profiles where phone='84987654321'");
  E = sql("select id from profiles where phone='84900000001'");
  sql(`delete from swap_groups where created_by in ('${F}','${W}','${E}');
       delete from swap_entries where debtor_id in ('${F}','${W}','${E}') or creditor_id in ('${F}','${W}','${E}');
       delete from vouches where from_id in ('${F}','${W}','${E}') or to_id in ('${F}','${W}','${E}');
       delete from money_entries where kind='doi_cong';
       delete from notifications where user_id in ('${F}','${W}','${E}');
       delete from jobs where note like 'test-xom%';
       delete from plots where name like 'test-xom%';
       update profiles set hamlet_id=null where id in ('${F}','${W}','${E}');
       delete from hamlets where commune_key='long hưng';
       update profiles set role='farmer', full_name='Chú Tư', commune='Long Hưng', district='Châu Thành', lat=10.30, lng=105.90, is_banned=false where id='${F}';
       update profiles set role='worker', full_name='Anh Bảy', commune='Long Hưng', district='Châu Thành', lat=10.31, lng=105.91, is_banned=false where id='${W}';
       update profiles set role='farmer', full_name='Cô Năm', commune='Long Hưng', district='Châu Thành', lat=10.32, lng=105.92, is_banned=false where id='${E}';`);

  // 1. Chú Tư: trang chủ hỏi ấp → gõ tên ấp mới → vào trang ấp
  await pf.goto(BASE + "/trang-chu");
  await vis(pf, "[data-testid=home-feed]").waitFor();
  ok("trang chủ hỏi 'Nhà mình ở ấp nào?'", await vis(pf, "[data-testid=ask-hamlet]").count());
  await vis(pf, "[data-testid=ask-hamlet]").click();
  await pf.waitForURL(/\/ap\/chon/);
  await vis(pf, "input[name=name]").waitFor();
  ok("chưa có ấp: hiện ô gõ tên", await vis(pf, "input[name=name]").count());
  await vis(pf, "input[name=name]").fill("Phú Hoà");
  await pf.getByRole("button", { name: "Vào Phú Hoà" }).click();
  await pf.waitForURL(/\/ap\/[0-9a-f-]{36}$/);
  const H = pf.url().split("/").pop();
  ok("tạo ấp, thêm chữ 'Ấp'", (await text(pf, "h1")) === "Ấp Phú Hoà", await text(pf, "h1"));
  ok("trang ấp: 1 nhà", (await text(pf, "header")).includes("1 nhà, xã Long Hưng"));
  ok("hồ sơ có ấp", sql(`select hamlet_id from profiles where id='${F}'`) === H);

  // 2. Chú Tư đăng việc đổi công (trả bằng công, không tiền)
  await pf.goto(BASE + "/dang-viec?tra=doi-cong");
  ok("form có chọn trả công, mặc định Đổi công", await vis(pf, "input[name=pay_kind][value=doi_cong]").isChecked());
  ok("ghi chú: chỉ bà con trong ấp thấy", (await text(pf, "[data-testid=swap-hint]")).includes("Ấp Phú Hoà"));
  ok("ẩn tiền công khi đổi công", !(await vis(pf, "#wage_amount").count()));
  await pf.locator("label:visible", { hasText: "Cấy" }).first().click();
  await vis(pf, "textarea[name=note]").fill("test-xom cấy ruộng sau nhà");
  await pf.getByRole("button", { name: "Xem lại rồi đăng" }).click();
  await pf.getByRole("button", { name: "Đăng việc", exact: true }).click();
  await pf.waitForURL(/viec-cua-toi/);
  const J = sql(`select id from jobs where owner_id='${F}' and note like 'test-xom%' order by created_at desc limit 1`);
  ok("tin lưu pay_kind + ấp, không tiền", sql(`select pay_kind||'|'||coalesce(hamlet_id::text,'')||'|'||coalesce(wage_amount::text,'-') from jobs where id='${J}'`) === `doi_cong|${H}|-`);

  // 3. Cô Năm chưa vào ấp: không thấy tin đổi công (RLS), cũng không được báo
  ok("người ngoài ấp không thấy tin đổi công", asUser(E, `select count(*) from jobs where id='${J}'`) === "0");
  ok("người ngoài ấp không được báo", sql(`select count(*) from notifications where user_id='${E}' and job_id='${J}'`) === "0");
  ok("người ngoài ấp không nhận được", asUser(E, `select apply_job('${J}')`) === "not_hamlet");

  // 4. Cô Năm: gõ "ap phu hoa" → gộp vào cùng ấp
  await pe.goto(BASE + "/ap/chon");
  ok("danh sách ấp có số nhà", (await text(pe, "form")).includes("Ấp Phú Hoà 1 nhà đang dùng"));
  await vis(pe, "input[value=moi]").check();
  await vis(pe, "input[name=name]").fill("ap phu hoa");
  await pe.getByRole("button", { name: /^Vào / }).click();
  await pe.waitForURL(new RegExp(`/ap/${H}$`));
  ok("gõ không dấu vẫn vào đúng ấp", sql(`select count(*) from hamlets where commune_key='long hưng'`) === "1");
  ok("trang ấp: 2 nhà", (await text(pe, "header")).includes("2 nhà"));
  ok("tin đổi công hiện ở 'Mới trong ấp'", (await text(pe, "[data-testid=hamlet-news]")).includes("Đổi công"));

  // 5. Anh Bảy bấm link mời → trang ấp → "Nhà mình ở Ấp Phú Hoà"
  await pw.goto(BASE + `/moi/${H}`);
  await pw.waitForURL(new RegExp(`/ap/${H}$`));
  await pw.getByRole("button", { name: "Nhà mình ở Ấp Phú Hoà" }).click();
  await pw.waitForFunction(() => document.body.innerText.includes("Mời nhà bên cạnh"));
  ok("link mời: vào ấp", sql(`select hamlet_id from profiles where id='${W}'`) === H);

  // 6. Cô Năm (nông dân) thấy tin đổi công ở "Trong ấp" và bấm nhận
  await pe.goto(BASE + "/trang-chu?xa=ap");
  ok("tab Trong ấp", (await vis(pe, "[data-testid=filter-scope]").inputValue()) === "ap");
  const card = vis(pe, "[data-testid=home-feed] li", { hasText: "test-xom" }).first();
  ok("tin đổi công có nhãn", (await card.innerText()).includes("Đổi công"));
  await card.getByRole("link", { name: "Gọi", exact: true }).click();
  await card.getByTestId("ask-booked").waitFor();
  ok("nông dân gọi nhận việc đổi công", sql(`select status from applications where job_id='${J}' and worker_id='${E}'`) === "pending");

  // 7. Chú Tư chọn Cô Năm, việc xong → sổ tự ghi Chú Tư nợ Cô Năm 1 công
  asUser(F, `select decide_application('${J}','${E}','chosen')`);
  sql(`update jobs set status='done' where id='${J}'`);
  ok("việc xong: tự ghi sổ", sql(`select days||'|'||status from swap_entries where job_id='${J}' and debtor_id='${F}' and creditor_id='${E}'`) === "1.0|ok");
  ok("báo người được nợ", sql(`select count(*) from notifications where user_id='${E}' and kind='swap'`) === "1");
  sql(`update jobs set status='open' where id='${J}'; update jobs set status='done' where id='${J}'`);
  ok("không ghi trùng khi xong lại", sql(`select count(*) from swap_entries where job_id='${J}'`) === "1");

  await pe.goto(BASE + "/van-cong");
  ok("Cô Năm: bà con nợ mình 1 công", (await text(pe, "[data-testid=swap-totals]")).includes("Bà con nợ mình 1 công"));
  ok("dòng Chú Tư nợ mình 1", (await text(pe, "[data-testid=swap-rows]")).includes("Nợ mình 1"));

  // 8. Cô Năm đăng việc đổi công → Chú Tư được nhắc qua phụ
  sql(`insert into jobs (owner_id, job_type, work_date, workers_needed, commune, district, lat, lng, note, pay_kind) values ('${E}','hai_trai',current_date+3,2,'Long Hưng','Châu Thành',10.32,105.92,'test-xom hái xoài','doi_cong')`);
  await pf.goto(BASE + "/van-cong");
  ok("Chú Tư: mình nợ 1 công", (await text(pf, "[data-testid=swap-totals]")).includes("Mình nợ bà con 1 công"));
  const rem = await text(pf, "[data-testid=swap-reminder]");
  ok("nhắc qua phụ người mình nợ", rem.includes("Cô Năm đang cần người") && rem.includes("Mình đang nợ 1 công"), rem);

  // 9. Trả tiền thay công → Cô Năm xác nhận → hết nợ, ghi vào Sổ thu chi hai bên
  await vis(pf, "summary", { hasText: "Trả tiền thay công" }).click();
  await vis(pf, "form[aria-label='Trả tiền thay công'] input[name=amount]").fill("250");
  await pf.getByRole("button", { name: "Ghi đã trả tiền" }).click();
  await pf.waitForFunction(() => document.body.innerText.includes("Chờ người kia bấm xác nhận"));
  ok("trả tiền: chờ xác nhận", sql(`select status||'|'||amount from swap_entries where kind='tra_tien' and debtor_id='${F}'`) === "pending|250000");
  await pe.goto(BASE + "/van-cong");
  ok("Cô Năm thấy dòng chờ xác nhận", (await text(pe, "[data-testid=swap-pending]")).includes("Chú Tư trả mình 250.000đ thay 1 công"));
  await vis(pe, "[data-testid=swap-pending] button", { hasText: "Đúng rồi" }).click();
  await pe.waitForFunction(() => document.body.innerText.includes("Hết nợ"));
  ok("hết nợ sau khi trả", (await text(pe, "[data-testid=swap-totals]")).includes("Bà con nợ mình 0 công"));
  ok("ghi Sổ thu chi hai bên", sql(`select string_agg(dir||':'||amount, ',' order by dir) from money_entries where kind='doi_cong'`) === "chi:250000,thu:250000");

  // 10. Anh Bảy ghi tay: mình làm cho Chú Tư 1,5 công → Chú Tư báo chưa đúng
  await pw.goto(BASE + "/van-cong");
  await vis(pw, "summary", { hasText: "Ghi tay" }).click();
  await vis(pw, "select[name=other]").selectOption(F);
  await vis(pw, "label", { hasText: "Mình làm cho họ" }).click();
  await vis(pw, "form[aria-label='Ghi công'] input[name=days]").fill("1,5");
  await vis(pw, "form[aria-label='Ghi công'] input[name=task]").fill("Làm cỏ");
  await pw.getByRole("button", { name: "Ghi vào sổ" }).click();
  await pw.waitForFunction(() => document.body.innerText.includes("chờ xác nhận"));
  ok("ghi tay: Chú Tư nợ 1,5 công, chờ", sql(`select days||'|'||status from swap_entries where creditor_id='${W}' and debtor_id='${F}'`) === "1.5|pending");
  ok("người ghi không tự xác nhận được", asUser(W, `select confirm_swap((select id from swap_entries where creditor_id='${W}' limit 1), true)`) === "bad");
  await pf.goto(BASE + "/van-cong");
  await vis(pf, "[data-testid=swap-pending] button", { hasText: "Chưa đúng" }).click();
  await pf.waitForFunction(() => !document.body.innerText.includes("Chờ mình xác nhận"));
  ok("báo sai: không tính vào sổ", sql(`select status from swap_entries where creditor_id='${W}'`) === "rejected");
  ok("người ghi được báo", sql(`select count(*) from notifications where user_id='${W}' and title like '%chưa đúng%'`) === "1");
  ok("ghi tay với người cùng ấp", asUser(F, `select add_swap('${W}','ho_lam',1)`) === "ok");
  sql(`delete from swap_entries where creditor_id='${W}' and status='pending'`);

  // 11. Nhóm vần công: lập nhóm 3 nhà, chọn ngày, báo cả nhóm (1 lần / giờ)
  await pf.goto(BASE + "/van-cong/nhom/moi");
  await vis(pf, "input[name=name]").fill("Nhóm cấy đầu kênh");
  await vis(pf, "label", { hasText: "Cô Năm" }).click();
  await vis(pf, "label", { hasText: "Anh Bảy" }).click();
  await pf.getByRole("button", { name: "Lập nhóm" }).click();
  await pf.waitForURL(/\/van-cong\/nhom\/[0-9a-f-]{36}$/);
  await pf.getByRole("heading", { name: "Nhóm cấy đầu kênh" }).waitFor();
  ok("nhóm 3 nhà", (await text(pf, "main")).includes("3 nhà, Ấp Phú Hoà"), (await text(pf, "main")).slice(0, 200));
  ok("thành viên được báo", sql(`select count(*) from notifications where title like '%nhóm vần công%' and user_id in ('${E}','${W}')`) === "2");
  await vis(pf, "summary", { hasText: "Chọn ngày ruộng nhà mình" }).click();
  const tomorrow = sql("select to_char((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1, 'YYYY-MM-DD')");
  const myTurn = vis(pf, "form[aria-label='Sửa lịch']").first();
  await myTurn.locator("input[name=work_date]").fill(tomorrow);
  await myTurn.locator("input[name=cong]").fill("6");
  await myTurn.getByRole("button", { name: "Lưu" }).click();
  await pf.waitForFunction(() => document.body.innerText.includes("Kế tiếp"));
  ok("lịch: ruộng nhà mình kế tiếp", (await text(pf, "[data-testid=group-turns] li")).includes("Ruộng nhà mình"));
  await pf.getByRole("button", { name: "Báo cả nhóm" }).click();
  await pf.waitForFunction(() => document.body.innerText.includes("Đã báo cả nhóm"));
  ok("báo cả nhóm", sql(`select count(*) from notifications where kind='swap_group'`) === "2");
  ok("báo lại ngay bị chặn", asUser(F, `select notify_swap_group((select id from swap_groups where created_by='${F}'), 'x')`) === "wait");
  ok("Cô Năm không sửa được ngày nhà khác", asUser(E, `select set_swap_turn((select id from swap_groups where created_by='${F}'), '${F}', current_date, 1, null)`) === "bad");

  // 12. Bà con biết nhà: Chú Tư xác nhận biết Anh Bảy
  await pf.goto(BASE + `/nguoi/${W}`);
  ok("hồ sơ: chưa ai biết", (await text(pf, "[data-testid=vouch-box]")).includes("Chưa có nhà nào"));
  await pf.getByRole("button", { name: "Tôi cũng biết nhà này" }).click();
  await vis(pf, "label", { hasText: "Từng làm chung" }).click();
  await pf.getByRole("button", { name: "Xác nhận biết nhà" }).click();
  await pf.waitForFunction(() => document.body.innerText.includes("1 nhà quanh đây biết nhà này"));
  ok("đếm 1 nhà biết", sql(`select vouch_count from profiles where id='${W}'`) === "1");
  ok("lưu quan hệ", sql(`select array_to_string(relations, ',') from vouches where from_id='${F}' and to_id='${W}'`) === "hang_xom,lam_chung");
  ok("Anh Bảy được báo", sql(`select count(*) from notifications where user_id='${W}' and kind='vouch'`) === "1");
  await pe.goto(BASE + `/nguoi/${W}`);
  const box = await text(pe, "[data-testid=vouch-box]");
  ok("người cùng ấp thấy 'mà mình quen'", box.includes("Có Chú Tư mà mình quen") && box.includes("Hàng xóm, Từng làm chung"), box);
  await pe.goto(BASE + "/nguoi-lam");
  ok("danh sách người làm hiện số nhà biết", (await vis(pe, "article", { hasText: "Anh Bảy" }).locator("[data-testid=vouch-line]").innerText()).includes("1 nhà quanh đây"));
  // Ở xa, khác ấp: không xác nhận được; tự xác nhận mình: không được
  sql(`update profiles set hamlet_id=null, lat=11.5, lng=106.9 where id='${E}'`);
  ok("ở xa khác ấp: không xác nhận được", asUser(E, `select vouch('${W}', array['hang_xom'])`) === "far");
  sql(`update profiles set hamlet_id='${H}', lat=10.32, lng=105.92 where id='${E}'`);
  ok("không tự xác nhận mình", asUser(W, `select vouch('${W}', '{}')`) === "self");
  ok("không ghi thẳng vào bảng", fails(() => asUser(E, `insert into vouches (from_id, to_id) values ('${E}','${W}')`)));
  // Rút lại
  await pf.goto(BASE + `/nguoi/${W}`);
  await pf.getByRole("button", { name: "Rút lại" }).click();
  await pf.waitForFunction(() => document.body.innerText.includes("Chưa có nhà nào"));
  ok("rút lại", sql(`select vouch_count from profiles where id='${W}'`) === "0");

  // 13. Trang ấp: ấp đang trồng gì, bà con trong ấp
  sql(`insert into plots (owner_id, name, crop, start_date, harvest_date) values ('${F}','test-xom ruộng','lua', current_date-80, current_date+10), ('${E}','test-xom vườn','xoai', current_date-100, current_date+60)`);
  await pw.goto(BASE + `/ap/${H}`);
  const crops = await text(pw, "[data-testid=hamlet-crops]");
  ok("ấp đang trồng: lúa, xoài", crops.includes("Lúa") && crops.includes("Xoài"), crops);
  ok("sắp thu hoạch trong 2 tuần", crops.includes("1 nhà thu hoạch lúa trong 2 tuần tới"));
  ok("bà con trong ấp: 3 nhà", (await vis(pw, "[data-testid=hamlet-members] li").count()) === 3);
  ok("không lộ thửa người khác", asUser(W, `select count(*) from plots where owner_id='${F}'`) === "0");

  // 14. Hồ sơ có lối tắt Ấp + Sổ vần công
  await pw.goto(BASE + "/ho-so");
  ok("hồ sơ có Ấp của tôi, Sổ đổi công", (await pw.getByRole("link", { name: /Ấp của tôi/ }).count()) > 0 && (await pw.getByRole("link", { name: /Sổ đổi công/ }).count()) > 0);
} catch (e) {
  ok("không lỗi kịch bản", false, e.message.split("\n")[0]);
} finally {
  ok("không lỗi JS trên trang", errs.length === 0, errs.join(" | "));
  await b.close();
  sql(`delete from jobs where note like 'test-xom%'; delete from plots where name like 'test-xom%'; delete from money_entries where kind='doi_cong';`);
  console.log(R.join("\n"));
  console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
}
