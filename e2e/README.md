# Test tự động (Playwright)

Mỗi file là một kịch bản chạy trên app thật (Next.js + Supabase local), giả lập điện thoại Pixel 7.

| File | Kiểm tra |
|---|---|
| `worker.mjs` | Hồ sơ người làm (kinh nghiệm, sở trường), trạng thái tìm việc, chấm sao |
| `apply.mjs` | Bấm Gọi trên tin việc: bên thuê nhận tên + số điện thoại, hỏi "Hẹn làm chưa?", nhắc ngày đã hẹn chỗ khác, "Đã hẹn người này", tự đủ người, báo không đi được, "Không tới", quyền (RLS) |
| `lich-lam.mjs` | Lịch làm: ba nút ngày mai / mốt / bữa kia có ngày âm, ngày rảnh gợi ý việc CẦN GẤP, hai việc một ngày (chưa rõ giờ / trùng / sát / đủ giờ, làm lâu hơn), ghi việc ngoài app, cả tháng, đã gọi, đã làm + đã nhận tiền, nhắc 6 giờ tối (cần CRON_SECRET), Sổ thu chi theo từng nông sản |
| `tiles.mjs` | Trang chủ chủ ruộng: chip thời tiết, thu, chi, trạng thái, việc cần làm, thuê người |
| `admin.mjs` | Báo cáo tin / người, trang quản trị, khoá tài khoản, số liệu pilot |
| `notify.mjs` | Thông báo trong app (chuông) và thông báo đẩy qua máy chủ push giả |
| `market.mjs` | Chợ nông sản (Phase 3): hồ sơ thương lái, đăng bán từ thửa có ảnh, khai có xe, nhắn giá, đồng ý, giao xong không cân + chấm sao, tin cần mua, bảng giá, báo cáo + ẩn tin, tin quá ngày, quyền theo vai trò |
| `feed.mjs` | Bảng tin xóm (Phase 4): đăng câu hỏi có ảnh + gợi ý sổ tay khi gõ, Nông dân giỏi gần đó được báo, trả lời kèm ảnh, Hay, chọn "đã giải quyết" → lưu Sổ tay + huy hiệu tự động, "Cách này giúp được tôi", lọc gần / mọi nơi, gửi Zalo (chép link), báo cáo + quản trị ẩn, trao / gỡ huy hiệu, quyền (RLS) |
| `cay-khac.mjs` | "Cây khác": tự gõ tên, gợi ý nhanh, chọn hình, bao lâu thu hoạch, số ký; soạn lịch việc theo giai đoạn (bỏ, thêm, số người); tiến độ theo giai đoạn + thuê người cả giai đoạn; sửa việc; trồng lại dùng lịch cũ |
| `wiki.mjs` | Sổ tay nhà nông: trang sổ tay, tìm không dấu (bài + sâu bệnh), trang cây, trang bài, mở được hết các bài |
| `home.mjs` | Trang chủ = bảng tin chung (việc làm, nông sản bán, cần mua, hỏi đáp) gần tôi / mọi nơi, mới nhất trước, lọc theo loại; mục Của tôi theo vai trò; nút ＋ Đăng theo vai trò; menu dưới (chạy sau feed.mjs) |
| `price.mjs` | Giá nông sản tham khảo: báo giá (sửa trong ngày, xoá), bảng giá gần tôi 30 km / cả nước, khoảng giá, xu hướng so tuần trước, chi tiết + biểu đồ, gợi ý giá ở thửa và đăng bán, quản trị ẩn tin sai, người làm chỉ xem, RLS, 6 ô thông dụng có tăng/giảm so với hôm qua, tìm nông sản khác (không dấu, tên gọi khác), thêm loại mới không trùng |
| `launch.mjs` | Điều khoản + đồng ý, xoá tài khoản, gửi OTP qua eSMS (giả), việc chạy mỗi sáng, trang mất mạng, ghi lỗi app |
| `pest-alert.mjs` | Cảnh báo sâu bệnh theo thửa: thông báo đầu ngày khi thửa sắp tới giai đoạn hay bị bệnh hoặc bà con trong 15 km báo bị (14 ngày qua), 1 cảnh báo / người / ngày, khung Gần bạn trên trang thửa (cần CRON_SECRET như launch.mjs) |
| `xom.mjs` | Kết nối xóm làng: chọn ấp (gõ tên mới, gộp tên không dấu, link mời), trang ấp (đang trồng gì, tin mới, bà con), tab Trong ấp, tin đổi công chỉ người cùng ấp thấy và nông dân nhận được, việc xong tự ghi Sổ vần công, nhắc qua phụ, trả tiền thay công + xác nhận + Sổ thu chi, ghi tay + báo sai, nhóm vần công xoay vòng, bà con biết nhà (5 km / cùng ấp, rút lại) |
| `tin-viec.mjs` | Đăng việc từ tiến độ mùa vụ: giữ tên việc đã chọn, không hỏi lại loại việc, ghi thêm việc phát sinh (nút bấm nhanh), tin hiện tên việc làm tiêu đề + phần ghi thêm |
| `bao-nhanh.mjs` | Báo nhanh: 7 loại tin, nhắc khi báo mất trộm, báo hàng xóm 5 km, số đo nước mặn gần nhau (3 km) gộp thành xác nhận, đủ 3 nhà → Đã xác nhận + báo rộng 10 km, đổi ý không thấy, người ở xa không xác nhận được, bảng độ mặn theo ấp, sâu bệnh hiện 🚨 Gần bạn trên thửa, giá rớt vào bảng giá tham khảo, gỡ tin, quản trị ẩn, 5 tin / ngày |
| `dang-giup.mjs` | Đăng giúp: thêm cô chú (đã hỏi ý, số sai), danh sách riêng tư, người làm đăng việc giùm + chọn gọi thẳng cô chú, tin hiện "… đăng giúp", đăng bán giùm, không đăng giùm người của người khác, giới hạn 5, quản trị cho tổ trưởng 30, bật nhận lời nhờ, Nhờ đăng giùm từ người cùng ấp → thông báo → Đăng giùm → Đã đăng xong báo lại, bỏ khỏi danh sách vẫn giữ tên trên tin cũ |
| `nha-minh.mjs` | Nhà mình (con em xa): ba mẹ tạo link mời, con bấm link khi chưa đăng nhập → đăng nhập → nhắc lời mời → vào, mặc định chỉ xem (RLS + RPC chặn sửa), ba mẹ cho sửa → con tick việc, ghi chi giùm, góp tiền ghi sổ thu chi hai bên, con mở trang Đặt hàng nhà mình, người ngoài đặt không cần đăng nhập (hành trình ruộng, không lộ tên thửa, giá máy chủ tính, tối đa 3 đơn/số, ≤100), gom đơn + đã chuyển khoản, ba mẹ báo đã gửi xe, cron nhắc con ruộng sắp thu (không trùng), rời Nhà mình hết xem |
| `viec-chung.mjs` | Việc chung của xóm: rủ nạo vét kênh (báo người cùng ấp), đám tang chỉ trong ấp, cả xã thấy việc khác, chưa chọn ấp thì nhắc, tham gia + nhà góp, trang chủ + trang ấp hiện việc sắp tới, xong việc ghi công (trừ người không tới) + hồ sơ "Đã góp sức", bơm nước chia phí theo công, cron nhắc trước 1 ngày, hoãn báo người tham gia, tối đa 5 việc/24 giờ |
| `ruong.mjs` | Trang Ruộng kiểu cảnh nông trại: mỗi thửa một cảnh vẽ, thửa sắp thu trước, nhãn còn mấy ngày thu, bấm ‹ › qua thửa, chạm cảnh mở bảng xem cây (giai đoạn, việc sắp tới), đóng, mở thửa từ bảng, ô cuối Thêm thửa |
| `dai-ly.mjs` | Đại lý vật tư: chọn vai trò, đăng món, bảng Excel (hình trong ô, hình nổi, dòng lỗi, chất cấm), gửi lại không trùng, CSV đổi giá, Google Sheet (máy chủ giả, cần `GOOGLE_SHEETS_BASE_URL=http://127.0.0.1:3199` lúc chạy app), giấy bán thuốc và quản trị duyệt, chọn đại lý rồi mới thấy giá, gọi, khen, khách hỏi, sổ thu chi, quyền (RLS) |
| `thuoc.mjs` | Thuốc & phân: thuốc cho từng sâu bệnh (giá, tiền / công, cách ly, xếp rẻ / cách ly ngắn / ít độc), chất cấm, lịch bón phân theo thửa (số công, đợt đang tới), báo giá thuốc / phân + đại lý rẻ nhất, ghi lần phun / bón vào thửa (tự tính tiền, cộng vào Chi, ngày hết cách ly), nhật ký hiện trên tin bán ở chợ, ẩn / xoá, RLS |
| `xe-cho.mjs` | Xe chở hàng: tin bán hiện thương lái quanh đây chia Có xe / Chưa có xe (lọc theo loại thương lái mua), đơn chủ ruộng lo xe thì nhắc tìm xe, đăng chuyến điền sẵn từ tin bán + đơn, người có xe trong bán kính được báo (ở xa / chưa bật thì không), bấm Gọi rồi ghi giá, chủ hàng bấm Đúng rồi, xe có phù hiệu hiện trước, mỗi xe chỉ có Gọi + Zalo, "Tôi đã có xe" (xe khác được báo, hoặc xe ngoài app), chở xong + chấm sao hai bên, hồ sơ xe + tiền tháng, giá tham khảo từ chuyến xong, sắp thu hoạch 10 ngày tới, huỷ chuyến báo người đã nhận, RLS |
| `don-hang.mjs` | Đơn mua bán từ cuộc gọi tới lúc trả đủ: Tin xóm thương lái có giá trước, hỏi "Chốt giá được chưa?" tới khi trả lời, ghi giá, hai bên xác nhận, cân từng bao có số lẻ (bao lạ hỏi lại, mất sóng vẫn cân, sửa / thêm bao có lịch sử), trả tiền từng lần có ảnh, đơn chưa đủ / đã đủ, đã gọi đã nhắn, lô mua ngoài app, cân cả xe, ai lo xe, nhắc 6 giờ chiều (cần CRON_SECRET), RLS |
| `nguoi-co-xe.mjs` | Vai trò Người có xe: khai xe, chuyến cần xe, Lịch chở 3 ngày tới (ngày rảnh gợi ý chuyến, báo trùng giờ ngay lúc ghi), gọi rồi ghi giá, chủ hàng xác nhận / chưa đúng, chuyến ngoài app, lịch tháng, giao xong ghi xăng + người phụ, chưa trả tiền thì chưa tính vào Thu, nhắc 6 giờ chiều (cần CRON_SECRET), RLS |
| `thuong-lai-ban-le.mjs` | Vai trò Chợ, bách hoá: ba vai trò lớn, nơi nhận hàng, cần mỗi ngày còn thiếu bao nhiêu, xếp người đi lấy (người của mình, tự chở, thuê xe trên app), người chở bấm từng chỗ, chủ ruộng biết ai tới, giống và lịch sử trồng trên tin bán, thương lái lớn ghi bán cho chợ nào, quyền xem (RLS) |
| `muot.mjs` | Chuyển trang mượt khi mạng chậm (khung trang và menu dưới hiện ngay, quay lại trang vừa xem khỏi chờ, vừa ghi dữ liệu thì thấy bản mới), phiên giả không vào được, trang Cách cài app, nhắc cài trên iPhone |

## Chạy trên máy

```bash
# 1. Supabase local (cần Docker)
export SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN=dummy
npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor,realtime,storage-api,postgres-meta,mailpit

# 2. .env.local: URL + publishable key của Supabase local, thêm VAPID và SUPABASE_SECRET_KEY để test push.
#    Cho launch.mjs thêm: CRON_SECRET=test-cron-secret, ESMS_BASE_URL=http://127.0.0.1:9555,
#    ESMS_API_KEY / ESMS_SECRET_KEY / ESMS_BRANDNAME=XIXAO bất kỳ, SEND_SMS_HOOK_SECRET như trong launch.mjs
npm run build
NODE_TLS_REJECT_UNAUTHORIZED=0 npx next start -p 3123   # cho phép gọi máy chủ push giả tự ký

# 3. Máy chủ push giả (cho notify.mjs), rồi chạy từng kịch bản
node e2e/push-mock.mjs &
node e2e/worker.mjs
```

Biến môi trường: `BASE_URL` (mặc định `http://localhost:3123`), `CHROME_PATH` (đường dẫn Chrome nếu không dùng trình duyệt của Playwright), `SHOT_DIR` (nơi lưu ảnh chụp, mặc định `/tmp/xixao-shots/`).

Số test trong config Supabase: `0912345678` (chủ ruộng), `0987654321` (người làm), `0900000001` (tài khoản để thử xoá; `feed.mjs` dùng làm Nông dân giỏi), `0900000002` (thương lái, cho `market.mjs`), mã OTP `123456`. `market.mjs` và `feed.mjs` cần storage-api, nên khi chạy nó bỏ `storage-api` khỏi danh sách `-x`. `thu-chi.mjs` chạy sau `market.mjs` (cần lô hàng đã giao của thương lái). Giữa hai lần đăng nhập cùng số cần cách nhau 5 giây (giới hạn gửi OTP). `pest-alert.mjs` và `price.mjs` dùng `0900000001` làm nông dân thứ hai: nếu vừa chạy `launch.mjs` (xoá tài khoản này) thì chạy `feed.mjs` trước để tạo lại.

Mỗi kịch bản in `PASS` / `FAIL` từng bước và dòng cuối là số bước đạt, ví dụ `22/22`.
