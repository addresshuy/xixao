// Kiểm tra nhãn thuốc, bao phân trước khi mua (ảnh nhãn giả lập) và trang nghi hàng giả. Cần 0912345678.
import { chromium, devices } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3123";
const SHOT = process.env.SHOT_DIR ?? "/tmp/xixao-shots/";
const R = [];
const ok = (n, v, x = "") => R.push(`${v ? "PASS" : "FAIL"} ${n} ${v ? "" : x}`);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
const c = await b.newContext({ ...devices["Pixel 7"] });
c.setDefaultTimeout(10000);
const p = await c.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
process.on("uncaughtException", async (e) => {
  console.log(R.join("\n"));
  console.log("ERROR", e.message.split("\n").slice(0, 8).join("\n"), p.url());
  await p.screenshot({ path: "/tmp/fail.png", fullPage: true });
  process.exit(1);
});
await p.goto(BASE + "/dang-nhap");
await p.locator("#phone:visible").fill("0912345678");
await p.locator("input[name=agree]:visible").check();
await p.getByRole("button", { name: "Gửi mã" }).click();
await p.locator("#otp:visible").fill("123456");
await p.getByRole("button", { name: "Xác nhận" }).click();
await p.waitForURL(/chon-vai-tro|ho-so|trang-chu|cho/);

const maker = await b.newPage({ viewport: { width: 1200, height: 1300 } });
async function label(name, text) {
  await maker.setContent(`<body style="margin:0;background:#8a7a5c"><div style="margin:70px 110px;width:980px;height:1140px;background:#fff;color:#114;transform:rotate(2deg);font-family:Arial;padding:50px;box-sizing:border-box"><h1 style="font-size:100px;margin:0">${name}</h1><p style="font-size:38px;line-height:1.6">${text}</p></div></body>`);
  return { name: "nhan.jpg", mimeType: "image/jpeg", buffer: await maker.screenshot({ type: "jpeg", quality: 75 }) };
}
const shot = (n) => p.screenshot({ path: `${SHOT}${n}.png`, fullPage: true, style: "nav[aria-label='Menu chính']{display:none!important}" });
const scan = async (img) => {
  await p.locator("main input[type=file], input[type=file]").first().setInputFiles(img);
  await p.getByText("Máy đang đọc chữ").waitFor();
  await p.getByText("Máy đang đọc chữ").waitFor({ state: "detached", timeout: 45000 });
};
const state = (k) => p.getByTestId(`check-${k}`).getAttribute("data-state");
const verdict = () => p.getByTestId("label-verdict").innerText();
const open = async (q = "") => {
  await p.goto(BASE + "/thuoc/kiem-tra" + q);
  await p.locator("input[type=file]").first().waitFor({ state: "attached" });
};

await p.goto(BASE + "/thuoc");
await p.getByTestId("check-entry").click();
await p.waitForURL(/kiem-tra/);
await p.getByRole("button", { name: "Phân bón" }).waitFor();
await shot("kt-1-vao");
await scan(await label("CHESS 50WG", "Thuốc trừ rầy<br>Hoạt chất: Pymetrozine 500 g/kg<br>Số đăng ký: 1234/CNĐKT-BVTV"));
ok("mặt trước: thấy hoạt chất, số đăng ký", (await state("chat")) === "co" && (await state("so")) === "co", await verdict());
ok("mặt trước: thiếu hạn, lô, công ty", (await verdict()).includes("Có 3 chỗ"), await verdict());
await shot("kt-2-thieu");
await scan(await label("Mặt sau", "Ngày sản xuất: 15/08/2025<br>Hạn sử dụng: 3 năm kể từ ngày sản xuất<br>Số lô: A2508<br>Công ty TNHH Nông Dược Ví Dụ<br>Ấp 3, tỉnh Vĩnh Long"));
ok("chụp thêm mặt sau: đủ, tính hạn từ ngày sản xuất", (await verdict()).includes("ghi đủ") && (await p.getByTestId("check-han").innerText()).includes("08/2028"), await p.getByTestId("label-result").innerText());
const all = await p.getByTestId("label-result").innerText();
ok("không bao giờ nói là hàng thật", all.includes("Nhãn đủ chưa chắc là hàng thật"));
await shot("kt-3-du");

await open();
await scan(await label("ANVIL 5SC", "Hexaconazole 50 g/l<br>SĐK: 88/CNĐKT-BVTV<br>Số lô: 77<br>NSX: 01/03/2021<br>HSD: 01/03/2024<br>Công ty Ví Dụ"));
ok("hết hạn: đừng mua", (await verdict()).includes("hết hạn") && (await state("han")) === "xau", await p.getByTestId("label-result").innerText());
await open();
await scan(await label("CO CHAY 20SL", "Paraquat 20% w/v<br>Số lô: 5"));
ok("chất cấm: đừng mua", /Đừng mua[\s\S]*Paraquat/.test(await verdict()), await verdict());

// Ảnh nhỏ tải trên mạng (chai tròn, chữ trắng trên nền cam, chữ nhỏ), quên đổi mục Phân bón / Thuốc
await maker.setViewportSize({ width: 780, height: 1100 });
await maker.setContent(`<body style="margin:0;background:#fff"><div style="margin:40px 190px;width:360px;height:1000px;border-radius:40px;background:linear-gradient(90deg,#777,#eee 30%,#fff 50%,#ccc 75%,#666);padding-top:300px;box-sizing:border-box;font-family:Arial"><div style="background:linear-gradient(90deg,#d8d060,#fffbd0 45%,#c9bf50);padding:10px 14px"><b style="font-size:15px">Thuốc trừ sâu cao cấp</b><div style="font-size:52px;font-weight:900;color:#d3121a">Vidutox 250EC</div><div style="background:#e8602c;color:#fff;font-weight:bold;font-size:17px;padding:4px 8px">Hoạt chất: Cypermethrin: 25% w/v</div><div style="height:220px;background:repeating-linear-gradient(40deg,#2c7a2c,#8bc34a 14px,#6b3f1d 22px)"></div><span style="font-size:15px">SĐK: 1406/CNĐKT-BVTV</span></div></div></body>`);
const small = { name: "nho.png", mimeType: "image/png", buffer: await maker.screenshot() };
await open("?loai=phan");
await scan(small);
const n = await p.getByTestId("label-result").innerText();
ok("ảnh nhỏ, chữ trắng nền màu: ra hoạt chất, số đăng ký", n.includes("Cypermethrin") && (await state("so")) === "co", n);
ok("tự chuyển sang mục Thuốc", (await p.getByRole("button", { name: "Thuốc", exact: true }).getAttribute("aria-pressed")) === "true");
await maker.setViewportSize({ width: 1200, height: 1300 });

await open("?loai=phan");
await scan(await label("NPK 20-20-15", "Công nghệ Mỹ<br>Đạm tổng số (Nts): 20%<br>Khối lượng tịnh 50 kg<br>Công ty Ví Dụ"));
const f = await p.getByTestId("label-result").innerText();
ok("phân: đọc tên, thành phần, nhắc công nghệ nước ngoài", f.includes("NPK 20-20-15") && (await state("chat")) === "co" && f.includes("nước ngoài"), f);
ok("phân: thiếu số quyết định lưu hành", (await state("so")) === "thieu", f);
await shot("kt-4-phan");
await p.getByTestId("check-so").getByRole("button", { name: "Tôi thấy có ghi" }).click();
ok("máy đọc sót: tự đánh dấu", (await state("so")) === "co");
await p.getByRole("link", { name: /nghi mua nhầm/ }).click();
await p.waitForURL(/nghi-gia/);
ok("có số gọi báo hàng giả", (await p.getByRole("link", { name: /1900 888 655/ }).getAttribute("href")) === "tel:1900888655");
await shot("kt-5-nghi-gia");
ok("không lỗi trang", errs.length === 0, errs.join(" | "));
console.log(R.join("\n"));
console.log(`${R.filter((r) => r.startsWith("PASS")).length}/${R.length}`);
await b.close();
process.exit(R.some((r) => r.startsWith("FAIL")) ? 1 : 0);
