// Máy chủ push giả (HTTPS, cổng 9443) để test thông báo đẩy khi không gọi được FCM/APNs.
// Ghi mỗi lần đẩy vào /tmp/pushmock/log.jsonl; endpoint bắt đầu bằng /dead trả 410 (đăng ký hết hạn).
import https from "node:https";
import fs from "node:fs";
import { execSync } from "node:child_process";

const dir = "/tmp/pushmock";
fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(`${dir}/key.pem`))
  execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${dir}/key.pem -out ${dir}/cert.pem -days 365 -subj /CN=localhost`, { stdio: "ignore" });
const log = `${dir}/log.jsonl`;
fs.writeFileSync(log, "");
https
  .createServer({ key: fs.readFileSync(`${dir}/key.pem`), cert: fs.readFileSync(`${dir}/cert.pem`) }, (req, res) => {
    let n = 0;
    req.on("data", (c) => (n += c.length));
    req.on("end", () => {
      fs.appendFileSync(
        log,
        JSON.stringify({ path: req.url, ttl: req.headers.ttl, urgency: req.headers.urgency, auth: (req.headers.authorization || "").slice(0, 6), enc: req.headers["content-encoding"], bytes: n }) + "\n",
      );
      res.writeHead(req.url.startsWith("/dead") ? 410 : 201);
      res.end();
    });
  })
  .listen(9443, () => console.log("push mock: https://localhost:9443"));
