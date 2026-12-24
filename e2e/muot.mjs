// Chuyển trang mượt + trang cài app: menu dưới không chớp mất, khung trang hiện ngay khi mạng chậm,
// quay lại trang vừa xem hiện ngay (giữ 30 giây) nhưng vừa ghi dữ liệu thì phải thấy bản mới, trang cách cài trên iPhone.
// Chạy sau worker.mjs (cần tài khoản 0987654321).
import { chromium, devices } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${x}`);
const errs = [];
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const DELAY = 1500; // giả mạng chậm: mọi lần hỏi trang mới chờ 1,5 giây

try {
  // 1. Trang cách cài app: xem được khi chưa đăng nhập
  const c = await b.newContext({ ...devices["Pixel 7"], permissions: ["clipboard-read", "clipboard-write"] });
  c.setDefaultTimeout(10000);
  await c.route(/api\.open-meteo\.com|tile\.openstreetmap/, (r) => r.abort());
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(BASE + "/");
  await p.getByRole("link", { name: /Cách cài app/ }).click();
  await p.waitForURL(/cai-app/);
  ok("Chưa đăng nhập vẫn xem được cách cài", await p.getByRole("heading", { name: "iPhone" }).isVisible());
  await p.getByRole("button", { name: "Chép địa chỉ app" }).click();
  await p.getByText("Đã chép").waitFor();
  ok("Chép địa chỉ app", (await p.evaluate(() => navigator.clipboard.readText())) === new URL(BASE).origin);
  ok("Không tràn ngang", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.screenshot({ path: SHOT + "cai-app.png", fullPage: true });
  ok("Có biểu tượng riêng cho iPhone", (await p.locator("link[rel=apple-touch-icon]").count()) === 1);

  // 2. Trang riêng vẫn chặn người chưa đăng nhập, kể cả khi có cookie phiên giả
  await p.goto(BASE + "/lich-lam");
  ok("Chưa đăng nhập thì về trang đăng nhập", p.url().includes("/dang-nhap"));

  await p.locator("#phone:visible").fill("0987654321");
  await p.locator("input[name=agree]:visible").check();
  await p.getByRole("button", { name: "Gửi mã" }).click();
  await p.locator("#otp:visible").fill("123456");
  await p.getByRole("button", { name: "Xác nhận" }).click();
  await p.waitForURL(/trang-chu/);
  const nav = p.locator("nav[aria-label='Menu chính']:visible");
  await nav.waitFor();
  await p.locator("[data-testid=home-feed]:visible").waitFor();

  const cookies = await c.cookies();
  const fake = await b.newContext({ ...devices["Pixel 7"] });
  const auth = cookies.filter((x) => x.name.startsWith("sb-"));
  const raw = auth.sort((x, y) => x.name.localeCompare(y.name)).map((x) => x.value).join("");
  const s = JSON.parse(Buffer.from(raw.replace(/^base64-/, ""), "base64url").toString());
  const [h, body] = s.access_token.split(".");
  s.access_token = `${h}.${body}.${"A".repeat(43)}`;
  await fake.addCookies([{ ...auth[0], name: auth[0].name.replace(/\.\d+$/, ""), value: "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url") }].filter((x) => x.value.length < 4000));
  const fp = await fake.newPage();
  await fp.goto(BASE + "/ho-so");
  await fp.waitForURL(/dang-nhap/, { timeout: 8000 }).catch(() => {});
  ok("Phiên giả chữ ký không vào được", (await fake.cookies()).length > 0 && fp.url().includes("/dang-nhap"), fp.url());
  await fake.close();

  // 3. Mạng chậm: khung trang và menu hiện ngay, không chớp mất menu
  await p.waitForTimeout(1500); // chờ tải trước khung các trang trong menu
  await c.route(/_rsc=/, async (r) => {
    if (!r.request().headers()["next-router-prefetch"]) await new Promise((f) => setTimeout(f, DELAY));
    await r.continue().catch(() => {});
  });
  await p.evaluate(() => {
    window.__gap = 0;
    const seen = () => [...document.querySelectorAll("nav[aria-label='Menu chính']")].some((n) => n.offsetParent !== null || n.getClientRects().length);
    const tick = () => {
      if (!seen()) window.__gap++;
      requestAnimationFrame(tick);
    };
    tick();
  });
  const go = async (name, url, done) => {
    const t = Date.now();
    await nav.getByRole("link", { name }).click();
    await p.waitForURL(url);
    const shell = Date.now() - t;
    await done().waitFor();
    return { shell, full: Date.now() - t };
  };
  const cal = () => p.getByRole("link", { name: /Ngày mai/ }).or(p.getByRole("button", { name: /Ngày mai/ })).locator("visible=true").first();
  const first = await go("Lịch làm", /lich-lam/, cal);
  ok("Chạm là chuyển trang ngay, dữ liệu tới sau", first.shell < 700 && first.full >= DELAY, JSON.stringify(first));
  const back = await go("Tin xóm", /trang-chu/, () => p.locator("[data-testid=home-feed]:visible"));
  const again = await go("Lịch làm", /lich-lam/, cal);
  ok("Quay lại trang vừa xem hiện ngay", again.full < 700, JSON.stringify({ back, again }));
  ok("Menu dưới không chớp mất lúc chuyển trang", (await p.evaluate(() => window.__gap)) === 0, String(await p.evaluate(() => window.__gap)));

  // 4. Vừa ghi dữ liệu thì trang đang giữ phải bỏ đi: đổi tên rồi về lại Tôi
  await go("Tôi", /ho-so/, () => p.locator("#sua:visible"));
  const input = p.locator("input[name=full_name]:visible");
  const old = await input.inputValue();
  const name = "Người thử " + (Date.now() % 1000);
  await input.fill(name);
  await p.getByRole("button", { name: /^Lưu/ }).click();
  await p.waitForURL(/trang-chu/);
  await go("Tôi", /ho-so/, () => p.locator("#sua:visible"));
  await p.getByRole("heading", { level: 1, name }).locator("visible=true").waitFor({ timeout: 5000 }).catch(() => {});
  ok("Sửa xong mở lại thấy bản mới", await p.getByRole("heading", { level: 1, name }).locator("visible=true").count() === 1);
  await p.locator("input[name=full_name]:visible").fill(old);
  await p.getByRole("button", { name: /^Lưu/ }).click();
  await p.waitForURL(/trang-chu/);

  // 5. iPhone chưa cài: nhắc cài ở trang chủ, bấm ẩn thì thôi
  const ic = await b.newContext({ ...devices["iPhone 14"], storageState: await c.storageState() });
  await ic.addInitScript(() => delete window.PushManager);
  const ip = await ic.newPage();
  await ip.goto(BASE + "/trang-chu");
  const tip = ip.locator("[data-testid=ios-install]:visible");
  await tip.waitFor({ timeout: 8000 }).catch(() => {});
  ok("iPhone chưa cài: có nhắc cài", (await tip.count()) === 1);
  await ip.screenshot({ path: SHOT + "nhac-cai-iphone.png" });
  await tip.getByRole("button", { name: /Ẩn/ }).click();
  await ip.reload();
  await ip.locator("[data-testid=home-feed]:visible").waitFor();
  ok("Bấm ẩn thì không nhắc nữa", (await tip.count()) === 0);
} catch (e) {
  R.push("FAIL ERROR " + e.message.slice(0, 400));
}
ok("Không lỗi trang", errs.length === 0, errs.join(" | ").slice(0, 300));
await b.close();
console.log(R.join("\n"));
console.log(`${R.filter((x) => x.startsWith("PASS")).length}/${R.length}`);
process.exit(R.some((x) => x.startsWith("FAIL")) ? 1 : 0);
