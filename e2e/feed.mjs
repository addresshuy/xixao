// Phase 4: Bảng tin xóm. Đăng câu hỏi có ảnh (gợi ý sổ tay khi gõ), Nông dân giỏi gần đó được báo,
// trả lời kèm ảnh, bấm Hay, người hỏi chọn "đã giải quyết" → lưu vào Sổ tay + tự có huy hiệu ở câu thứ 3,
// "Cách này giúp được tôi", câu hỏi giống sau được gợi ý bài đó, lọc gần / mọi nơi, báo cáo + quản trị ẩn,
// trao / gỡ huy hiệu, quyền (RLS).
// Cần Supabase local có storage-api, chạy sau `supabase db reset` hoặc trên DB đã có 0019.
import { chromium, devices } from "playwright";
import { execSync } from "node:child_process";
import zlib from "node:zlib";
import fs from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const DB = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execSync(`psql -qAt ${DB} -c "${q}"`).toString().trim();
const asUser = (uid, q) =>
  execSync(`psql -qAt ${DB} -c "set role authenticated; set request.jwt.claims='{\\"sub\\":\\"${uid}\\",\\"role\\":\\"authenticated\\"}'; ${q}" 2>&1 || true`).toString();
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const seen = (l, timeout = 8000) => l.first().waitFor({ timeout }).then(() => true).catch(() => false);
fs.mkdirSync(SHOT, { recursive: true });
// Chờ server action ghi xong (tối đa 8 giây)
async function waitSql(q, want) {
  for (let i = 0; i < 40; i++) {
    if (sql(q) === want) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

// Ảnh PNG 40x40 màu lá úa, tạo tại chỗ
function png(w = 40, h = 40) {
  const crc = (buf) => {
    let c, k = -1;
    for (const b of buf) { c = (k ^ b) & 0xff; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; k = (k >>> 8) ^ c; }
    return (k ^ -1) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([190, 170, 60], y * (w * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const photo = { name: "la-lua.png", mimeType: "image/png", buffer: png() };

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
  await p.waitForURL(/chon-vai-tro|ho-so|trang-chu|cho/);
  return p;
}
let cur;
process.on("uncaughtException", async (e) => {
  console.log(R.join("\n"));
  console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), cur?.url());
  await cur?.screenshot({ path: "/tmp/fail.png", fullPage: true });
  process.exit(1);
});

// Dọn dữ liệu bảng tin của lần chạy trước
sql("delete from community_tips; delete from posts; delete from reports where post_id is not null or comment_id is not null or tip_id is not null");
sql("delete from notifications where kind in ('post_comment','question','tip_saved','expert')");

// 1. Ba người: chủ ruộng hỏi (A, quản trị), người làm trả lời (W), Nông dân giỏi gần đó (E)
const A = await session("0912345678"); cur = A;
const W = await session("0987654321");
const E = await session("0900000001");
const aid = sql("select id from profiles where phone='84912345678'");
const wid = sql("select id from profiles where phone='84987654321'");
const eid = sql("select id from profiles where phone='84900000001'");
sql(`update profiles set role='farmer', full_name=coalesce(full_name,'Chú Tư'), commune='Tân Phú', district='Châu Thành', lat=10.30, lng=105.90, is_admin=true, is_banned=false where id='${aid}'`);
sql(`update profiles set role='worker', full_name='Anh Sáu Lúa', commune='Tân Phú', district='Châu Thành', lat=10.31, lng=105.91, is_banned=false, solved_count=2, helped_count=0, expert=false, expert_locked=false, expert_note=null, expert_crops='{}', notify_questions=true where id='${wid}'`);
sql(`update profiles set role='farmer', full_name='Cô Bảy', commune='Phú Hưng', district='Châu Thành', lat=10.35, lng=105.95, is_banned=false, expert=true, expert_crops='{lua}', expert_note='Lúa 1,1 tấn/công', notify_questions=true, solved_count=0, helped_count=0 where id='${eid}'`);
const aName = sql(`select full_name from profiles where id='${aid}'`);
const photosBefore = Number(sql("select count(*) from storage.objects where bucket_id='posts'"));

// 2. Bảng tin trống, nút đăng; menu người làm có Bảng tin
await W.goto(BASE + "/bang-tin"); cur = W;
ok("Bảng tin mở được", await seen(W.getByRole("heading", { name: "🏡 Bảng tin xóm" })));
ok("Bảng tin trống có lời mời", await seen(W.getByText("Chưa có bài nào")));
ok("Menu người làm có Trang chủ (bảng tin chung)", await seen(W.locator("nav[aria-label='Menu chính'] a[href='/trang-chu']")));

// 3. A đăng câu hỏi có ảnh; gõ thì sổ tay gợi ý bài sâu bệnh giống
cur = A;
await A.goto(BASE + "/bang-tin");
await A.getByRole("link", { name: "🙋 Hỏi bà con" }).click();
await A.waitForURL("**/bang-tin/dang?loai=hoi");
ok("Mặc định chọn Hỏi bà con", await A.locator("input[name=kind][value=hoi]").isChecked());
await A.locator("label.chip:visible", { hasText: "Lúa" }).click();
ok("Có ô chọn sâu bệnh khi là câu hỏi lúa", await seen(A.locator("#pest_key")));
await A.locator("#body").fill("Lúa 45 ngày bị cháy lá, vết bệnh hình thoi màu xám, viền nâu. Có ai bị vậy không, xử lý sao?");
ok("Đăng thẳng, không chặn bằng gợi ý", (await A.getByText("Sổ tay có thể đã có câu trả lời").count()) === 0);
await A.locator("input[name=photo_pick]").setInputFiles(photo);
ok("Ảnh hiện xem trước", await seen(A.locator("img[alt='Ảnh 1']")));
await A.screenshot({ path: SHOT + "70-bang-tin-dang.png", fullPage: true });
await A.getByRole("button", { name: "Đăng lên bảng tin" }).click();
await A.waitForURL(/\/bang-tin\/[0-9a-f-]{36}\?moi=1/);
const pid = A.url().match(/bang-tin\/([0-9a-f-]{36})/)[1];
ok("Đăng xong, nhắc gửi qua Zalo", await seen(A.getByText("Đã đăng lên bảng tin xóm")) && await seen(A.getByRole("button", { name: /Gửi qua Zalo/ })));
ok("Bài lưu đúng", sql(`select kind||'|'||crop||'|'||crop_label||'|'||cardinality(photos)||'|'||commune from posts where id='${pid}'`) === "hoi|lua|Lúa|1|Tân Phú");
ok("Ảnh lên bucket posts", Number(sql("select count(*) from storage.objects where bucket_id='posts'")) === photosBefore + 1);

// Gửi qua Zalo: máy không có bảng chia sẻ thì chép link
await A.context().grantPermissions(["clipboard-read", "clipboard-write"]);
await A.evaluate(() => { delete Navigator.prototype.share; });
await A.getByRole("button", { name: /Gửi qua Zalo/ }).first().click();
ok("Chép link để dán vào Zalo", await seen(A.getByText("Đã chép link. Mở Zalo")));
ok("Link chép đúng bài", (await A.evaluate(() => navigator.clipboard.readText())).includes(`/bang-tin/${pid}`));

// 4. Nông dân giỏi gần đó (rành lúa) được báo; người không có huy hiệu thì không
ok("Nông dân giỏi gần đó nhận thông báo câu hỏi", sql(`select count(*) from notifications where user_id='${eid}' and kind='question' and url='/bang-tin/${pid}'`) === "1");
ok("Người chưa có huy hiệu không bị báo", sql(`select count(*) from notifications where user_id='${wid}' and kind='question'`) === "0");

// 5. W thấy bài ở "Gần tôi", trả lời kèm ảnh; A được báo
cur = W;
await W.goto(BASE + "/bang-tin");
ok("Bài hiện trên bảng tin gần tôi", await seen(W.getByText("vết bệnh hình thoi")));
ok("Thẻ bài có loại + cây", await seen(W.getByText("🙋 Hỏi bà con")) && await seen(W.locator(".tag", { hasText: "Lúa" })));
await W.getByText("vết bệnh hình thoi").click();
await W.waitForURL(`**/bang-tin/${pid}`);
ok("Sổ tay gợi ý bài giống ngay dưới câu hỏi", await seen(W.getByText("Sổ tay có bài giống câu hỏi này")) && await seen(W.locator("a[href='/so-tay/lua/dao-on']")));
await W.locator("textarea[name=body]:visible").fill("Đạo ôn đó. Rút nước bớt, ngưng bón đạm, phun thuốc có hoạt chất Tricyclazole lúc chiều mát, 5 ngày sau phun lại. Ruộng tui hết sau 1 tuần.");
await W.locator("input[name=photo_pick]").setInputFiles(photo);
await W.getByRole("button", { name: "Gửi", exact: true }).click();
ok("Trả lời hiện ra", await seen(W.getByText("Ruộng tui hết sau 1 tuần")));
ok("Trả lời có ảnh", await seen(W.locator("img[alt='Ảnh kèm trả lời']")));
ok("Ô trả lời được xoá sau khi gửi", (await W.locator("textarea[name=body]:visible").inputValue()) === "");
ok("Đếm 1 trả lời", sql(`select comment_count from posts where id='${pid}'`) === "1");
ok("Người hỏi được báo có trả lời", sql(`select count(*) from notifications where user_id='${aid}' and kind='post_comment' and url='/bang-tin/${pid}'`) === "1");
// Trả lời thêm khi thông báo cũ chưa đọc thì không báo lặp
asUser(eid, `insert into post_comments (post_id, author_id, body) values ('${pid}', '${eid}', 'Nhớ đừng sạ dày quá nha.')`);
ok("Không báo lặp khi chưa đọc", sql(`select count(*) from notifications where user_id='${aid}' and kind='post_comment'`) === "1");

// 6. Bấm Hay rồi bỏ
await W.getByRole("button", { name: /👍 Hay · 0/ }).click();
ok("Bấm Hay", await seen(W.getByRole("button", { name: /👍 Hay · 1/ })) && sql(`select like_count from posts where id='${pid}'`) === "1");
await W.getByRole("button", { name: /👍 Hay · 1/ }).click();
ok("Bỏ Hay", await seen(W.getByRole("button", { name: /👍 Hay · 0/ })) && sql(`select like_count from posts where id='${pid}'`) === "0");
ok("Người trả lời không thấy nút chọn giải quyết", (await W.getByText("Cách này đã giải quyết được").count()) === 0);

// 7. Quyền (RLS)
ok("Không tự sửa số Hay", !asUser(wid, `update posts set like_count=99 where id='${pid}' returning id`).includes(pid) && sql(`select like_count from posts where id='${pid}'`) === "0");
ok("Không tự đánh dấu câu trả lời giải quyết", /row-level security/.test(asUser(wid, `insert into post_comments (post_id, author_id, body, is_solution) values ('${pid}', '${wid}', 'x', true)`)));
ok("Người khác không chọn hộ được", asUser(wid, `select mark_solved('${pid}', (select id from post_comments where post_id='${pid}' limit 1), 'abc')`).includes("not_owner"));
ok("Không tự viết vào sổ tay", /permission denied|row-level security/.test(asUser(wid, `insert into community_tips (title, question, answer) values ('abc','q','a')`)));
ok("Không tự trao huy hiệu", /permission denied/.test(asUser(wid, `update profiles set expert=true where id='${wid}'`)));
ok("Không đăng bài giả tên người khác", /row-level security/.test(asUser(wid, `insert into posts (author_id, kind, body) values ('${aid}', 'kinh_nghiem', 'abc')`)));

// 8. A chọn câu của W "đã giải quyết" → lưu vào sổ tay, W đủ 3 câu → tự có huy hiệu
cur = A;
await A.goto(BASE + `/bang-tin/${pid}`);
ok("Người hỏi thấy hướng dẫn chọn", await seen(A.getByText("Làm theo thấy hết bệnh")));
const wComment = A.locator("div.rounded-2xl", { hasText: "Ruộng tui hết sau 1 tuần" }).last();
await wComment.getByText("✅ Cách này đã giải quyết được").click();
await wComment.locator("input[name=title]").fill("Lúa bị đạo ôn lá: rút nước, ngưng đạm, phun 2 lần");
await A.screenshot({ path: SHOT + "71-bang-tin-giai-quyet.png", fullPage: true });
await wComment.getByRole("button", { name: "Lưu vào sổ tay" }).click();
ok("Báo đã lưu vào sổ tay", await seen(A.getByText("Đã lưu vào Sổ tay").first()));
const tid = sql(`select id from community_tips where post_id='${pid}'`);
ok("Bài sổ tay tạo đúng", sql(`select title||'|'||crop||'|'||answer_by||'|'||cardinality(photos)||'|'||(answer_photo is not null) from community_tips where id='${tid}'`) === `Lúa bị đạo ôn lá: rút nước, ngưng đạm, phun 2 lần|lua|${wid}|1|true`);
ok("Câu hỏi chuyển Đã giải quyết", sql(`select status from posts where id='${pid}'`) === "solved");
ok("Người trả lời tự có huy hiệu ở câu thứ 3", sql(`select solved_count||'|'||expert||'|'||array_to_string(expert_crops,',') from profiles where id='${wid}'`) === "3|true|lua");
ok("Người trả lời được báo lưu sổ tay + huy hiệu", sql(`select string_agg(kind, ',' order by id) from notifications where user_id='${wid}' and kind in ('tip_saved','expert')`) === "tip_saved,expert");
await A.reload();
ok("Câu giải quyết lên đầu, viền xanh", (await A.locator("p", { hasText: "✅ Cách đã giải quyết được" }).count()) === 1);
ok("Tên người trả lời có huy hiệu", await seen(A.locator("span", { hasText: "Nông dân giỏi" })));
ok("Hết nút chọn sau khi đã chọn", (await A.getByText("✅ Cách này đã giải quyết được").count()) === 0);
ok("Không chọn lần 2", asUser(aid, `select mark_solved('${pid}', (select id from post_comments where post_id='${pid}' and author_id='${eid}'), 'abc')`).includes("not_open"));

// 9. Trang sổ tay bà con; E bấm "Cách này giúp được tôi"
cur = E;
await E.goto(BASE + `/so-tay/kinh-nghiem/${tid}`);
ok("Trang kinh nghiệm bà con", await seen(E.getByRole("heading", { name: "Lúa bị đạo ôn lá: rút nước, ngưng đạm, phun 2 lần" })));
ok("Ghi tên người trả lời", await seen(E.getByText("Anh Sáu Lúa")));
ok("Câu hỏi không ghi tên người hỏi", (await E.getByText(aName, { exact: false }).count()) === 0);
ok("Nhắc đây không phải khuyến cáo chính thức", await seen(E.getByText("không phải khuyến cáo chính thức")));
await E.getByRole("button", { name: /Cách này giúp được tôi/ }).click();
ok("Bấm cảm ơn", await seen(E.getByText("Bạn đã cảm ơn")));
ok("Cộng lượt giúp cho bài và người trả lời", sql(`select t.helped_count||'|'||p.helped_count from community_tips t join profiles p on p.id=t.answer_by where t.id='${tid}'`) === "1|1");
ok("Không cảm ơn 2 lần", /duplicate key/.test(asUser(eid, `insert into tip_helps (tip_id, user_id) values ('${tid}', '${eid}')`)));
ok("Người trả lời không tự cảm ơn", /row-level security/.test(asUser(wid, `insert into tip_helps (tip_id, user_id) values ('${tid}', '${wid}')`)));
await E.screenshot({ path: SHOT + "72-so-tay-kinh-nghiem.png", fullPage: true });

// 10. Sổ tay: danh sách, trang cây, trang sâu bệnh, tìm kiếm
await E.goto(BASE + "/so-tay");
ok("Sổ tay có mục Kinh nghiệm bà con", await seen(E.getByText("🌟 Kinh nghiệm bà con")) && await seen(E.locator(`a[href='/so-tay/kinh-nghiem/${tid}']`)));
ok("Sổ tay có nút Hỏi bà con", await seen(E.getByText("Hỏi bà con trong xóm")));
await E.goto(BASE + "/so-tay/lua");
ok("Trang cây lúa có kinh nghiệm bà con", await seen(E.locator(`a[href='/so-tay/kinh-nghiem/${tid}']`)));
sql(`update community_tips set pest_key='dao-on' where id='${tid}'`);
await E.goto(BASE + "/so-tay/lua/dao-on");
ok("Trang đạo ôn có 'Bà con đã trị được'", await seen(E.getByText("🌟 Bà con đã trị được")) && await seen(E.locator(`a[href='/so-tay/kinh-nghiem/${tid}']`)));
ok("Trang sâu bệnh có nút hỏi bà con chọn sẵn", (await E.locator("a", { hasText: "Hỏi bà con trong xóm" }).getAttribute("href")) === "/bang-tin/dang?loai=hoi&cay=lua&benh=dao-on");
await E.goto(BASE + "/so-tay?q=" + encodeURIComponent("đạo ôn lá"));
ok("Tìm trong sổ tay ra kinh nghiệm bà con", await seen(E.locator(`a[href='/so-tay/kinh-nghiem/${tid}']`)));

// 11. Câu hỏi giống sau này: đăng thẳng, bên dưới là bài sổ tay bà con + bài đăng cùng chủ đề
await E.goto(BASE + "/bang-tin/dang?loai=hoi&cay=lua&benh=dao-on");
ok("Chọn sẵn cây + bệnh từ link", (await E.locator("#pest_key").inputValue()) === "dao-on");
await E.locator("#body").fill("Ruộng tui lúa bị đạo ôn lá, rút nước rồi mà chưa hết, phun gì?");
await E.getByRole("button", { name: "Đăng lên bảng tin" }).click();
await E.waitForURL(/\/bang-tin\/[0-9a-f-]{36}\?moi=1/);
const qid2 = E.url().match(/bang-tin\/([0-9a-f-]{36})/)[1];
ok("Câu hỏi giống được chỉ tới bài sổ tay bà con", await seen(E.locator(`a[href='/so-tay/kinh-nghiem/${tid}']`)));
const topic = E.locator("section[aria-label='Bài đăng cùng chủ đề']");
ok("Có mục 'Bài đăng cùng chủ đề với bạn'", await seen(topic.getByText("Bài đăng cùng chủ đề với bạn")));
ok("Bài cùng chủ đề (đã giải quyết) hiện ở đó", await seen(topic.locator(`a[href='/bang-tin/${pid}']`)) && await seen(topic.getByText("Đã giải quyết")));
await E.screenshot({ path: SHOT + "73-cung-chu-de.png", fullPage: true });
cur = W;
await W.goto(BASE + `/bang-tin/${pid}`);
ok("Bài cũ cũng thấy câu hỏi mới cùng chủ đề", await seen(W.locator(`section[aria-label='Bài đăng cùng chủ đề'] a[href='/bang-tin/${qid2}']`)));
cur = E;
await E.goto(BASE + "/bang-tin/dang");

// 12. Đăng khoe mùa không cây; lọc loại; gần / mọi nơi
await E.locator("label", { hasText: "Khoe mùa" }).click();
ok("Khoe mùa không bắt chọn sâu bệnh", (await E.locator("#pest_key").count()) === 0);
await E.locator("#body").fill("Vụ này ruộng nhà được 1 tấn 1/công, bán 9 giá. Mừng quá bà con ơi!");
await E.getByRole("button", { name: "Đăng lên bảng tin" }).click();
await E.waitForURL(/\/bang-tin\/[0-9a-f-]{36}\?moi=1/);
const kid = E.url().match(/bang-tin\/([0-9a-f-]{36})/)[1];
sql(`insert into posts (author_id, kind, body, commune, district, lat, lng) values ('${eid}', 'rao_vat', 'Bán máy xới cũ ở Cần Thơ xa lắm', 'An Bình', 'Ninh Kiều', 10.03, 105.78)`);
cur = W;
await W.goto(BASE + "/bang-tin?loai=khoe_mua");
ok("Lọc khoe mùa", await seen(W.getByText("1 tấn 1/công")) && (await W.getByText("vết bệnh hình thoi").count()) === 0);
await W.goto(BASE + "/bang-tin");
ok("Gần tôi ẩn bài xa (~40 km)", await seen(W.getByText("1 tấn 1/công")) && (await W.getByText("Bán máy xới cũ").count()) === 0);
await W.getByRole("link", { name: "🗺️ Mọi nơi" }).click();
ok("Mọi nơi thấy bài xa", await seen(W.getByText("Bán máy xới cũ")));
ok("Thẻ Đã giải quyết trên bảng tin", await seen(W.locator(".tag", { hasText: "✅ Đã giải quyết" })));
await W.screenshot({ path: SHOT + "74-bang-tin.png", fullPage: true });

// 13. Huy hiệu: trang quyền lợi; hồ sơ; danh sách người làm
await W.goto(BASE + "/ho-so/huy-hieu");
ok("Trang huy hiệu: đã là Nông dân giỏi", await seen(W.getByText("Bạn là Nông dân giỏi")));
ok("Trang huy hiệu có quyền lợi", await seen(W.getByText("Ưu tiên ở chợ")) && await seen(W.getByText("Được hỏi trước")));
await W.getByRole("button", { name: /Đang nhận câu hỏi gần bạn/ }).click();
ok("Tắt nhận câu hỏi", await seen(W.getByRole("button", { name: /Đã tắt câu hỏi gần bạn/ })) && sql(`select notify_questions from profiles where id='${wid}'`) === "f");
await W.screenshot({ path: SHOT + "75-huy-hieu.png", fullPage: true });
await W.goto(BASE + "/ho-so");
ok("Hồ sơ hiện huy hiệu + lối tắt", await seen(W.locator("a[href='/ho-so/huy-hieu']").first()) && await seen(W.locator("span", { hasText: "Nông dân giỏi" })));
cur = A;
await A.goto(BASE + "/nguoi-lam");
ok("Người làm có huy hiệu trong danh sách", await seen(A.locator("article", { hasText: "Anh Sáu Lúa" }).locator("span", { hasText: "Nông dân giỏi" })));
await A.goto(BASE + "/trang-chu");
ok("Trang chủ chủ ruộng là bảng tin chung", await seen(A.locator("[data-testid=home-feed]")));

// 14. Báo cáo bài, quản trị ẩn; gỡ / trao huy hiệu
cur = W;
await W.goto(BASE + `/bang-tin/${kid}`);
await W.getByText("🚩 Báo cáo bài này").click();
ok("Lý do báo cáo bảng tin có 'Chỉ sai'", await seen(W.getByText("Chỉ sai cách, dễ gây hại")) && (await W.getByText("Làm xong không trả công").count()) === 0);
await W.locator("label", { hasText: "Tin rác, quảng cáo" }).click();
await W.getByRole("button", { name: "Gửi báo cáo" }).click();
ok("Gửi báo cáo bài", await seen(W.getByText("Đã gửi báo cáo")));
cur = A;
await A.goto(BASE + "/quan-tri");
ok("Quản trị thấy số liệu bảng tin", await seen(A.getByText("🏡 Bảng tin xóm 30 ngày")));
const card = A.locator("article", { hasText: "Bài bảng tin" });
ok("Quản trị thấy báo cáo bài", await seen(card) && await seen(card.getByText("1 tấn 1/công")));
await card.getByRole("button", { name: "🙈 Ẩn" }).click();
ok("Quản trị ẩn bài", (await waitSql(`select status from posts where id='${kid}'`, "hidden")) && sql(`select count(*) from reports where post_id='${kid}' and not resolved`) === "0");
await W.goto(BASE + "/bang-tin?xa=tat-ca");
ok("Bài bị ẩn mất khỏi bảng tin", await seen(W.getByText("Bán máy xới cũ")) && (await W.getByText("1 tấn 1/công").count()) === 0);
const row = A.locator("section[aria-label='Nông dân giỏi'] div.flex-col", { hasText: "Anh Sáu Lúa" });
await row.getByRole("button", { name: "Gỡ huy hiệu" }).click();
ok("Gỡ huy hiệu, khoá tự động", await waitSql(`select expert||'|'||expert_locked from profiles where id='${wid}'`, "false|true"));
await A.locator("section[aria-label='Nông dân giỏi'] div.flex-col", { hasText: "Anh Sáu Lúa" }).locator("input[name=note]").fill("Lúa ST25 1 tấn/công, 10 năm kinh nghiệm");
await A.locator("section[aria-label='Nông dân giỏi'] div.flex-col", { hasText: "Anh Sáu Lúa" }).getByRole("button", { name: "🌟 Trao" }).click();
ok("Trao lại huy hiệu có ghi thành quả", await waitSql(`select expert||'|'||expert_note from profiles where id='${wid}'`, "true|Lúa ST25 1 tấn/công, 10 năm kinh nghiệm"));
ok("Người không phải quản trị không trao được", asUser(wid, `select admin_set_expert('${wid}', true, 'x')`).includes("not_admin"));

// 15. Xoá bài của mình: bài sổ tay vẫn còn, ảnh câu hỏi giữ cho sổ tay
cur = A;
await A.goto(BASE + `/bang-tin/${pid}`);
await A.getByRole("button", { name: "🗑️ Xoá bài" }).click();
await A.waitForURL("**/bang-tin");
ok("Xoá bài gốc, sổ tay vẫn còn", sql(`select count(*) from posts where id='${pid}'`) === "0" && sql(`select count(*)||'|'||coalesce(post_id::text,'null') from community_tips where id='${tid}' group by post_id`) === "1|null");
ok("Ảnh câu hỏi còn cho sổ tay", Number(sql("select count(*) from storage.objects where bucket_id='posts'")) >= photosBefore + 2);

// Trả huy hiệu về như cũ để các bộ test khác (worker.mjs so tên người làm) không bị ảnh hưởng
sql(`update profiles set expert=false, expert_locked=false, expert_note=null, solved_count=0, helped_count=0 where id in ('${wid}', '${eid}')`);

ok("Không lỗi JS trên trang", errs.length === 0, errs.slice(0, 3).join(" | "));
await b.close();
console.log(R.join("\n"));
const fail = R.filter((r) => r.startsWith("FAIL")).length;
console.log(`${R.length - fail}/${R.length} passed`);
process.exit(fail ? 1 : 0);
