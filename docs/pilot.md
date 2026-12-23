# Đưa Xì Xào lên mạng cho pilot

Hướng dẫn cho Sprint 5: chạy thử với một xã pilot, đo chỉ số chính, xử lý báo cáo.

## 1. Supabase (database, đăng nhập)

1. Tạo project tại https://supabase.com, chọn **Region: Southeast Asia (Singapore)** cho nhanh.
2. Chạy lần lượt các file trong `supabase/migrations/` (0001 → 0013, đúng thứ tự số), bằng một trong hai cách:
   - **SQL Editor:** dán và chạy từng file theo đúng thứ tự số.
   - **CLI:** `npx supabase link --project-ref <mã project>` rồi `npx supabase db push`.
3. **Authentication → Sign In / Providers → Phone**, bật Phone.
   - Lúc thử: thêm **Test phone numbers** (ví dụ `84912345678=123456`) để không tốn tiền SMS.
   - Lúc pilot thật: gửi OTP qua **eSMS.vn** bằng **Send SMS Hook** (app có sẵn `/api/sms-hook`):
     1. Đăng ký tài khoản eSMS, đăng ký **brandname** và **mẫu tin CSKH** trùng khớp với nội dung sau (mất vài ngày, nên làm sớm):
        `Ma xac thuc Xi Xao cua ban la {OTP}. Ma co hieu luc trong 5 phut. Khong chia se ma nay cho bat ky ai.`
     2. Supabase → **Authentication → Auth Hooks → Send SMS hook** → chọn **HTTPS**, URL `https://<tên miền>/api/sms-hook`, bấm tạo secret.
     3. Trên Vercel thêm: `SEND_SMS_HOOK_SECRET` (secret vừa tạo, dạng `v1,whsec_...`), `ESMS_API_KEY`, `ESMS_SECRET_KEY`, `ESMS_BRANDNAME`. Thử trước với `ESMS_SANDBOX=1` (eSMS kiểm tra nhưng không gửi, không tính tiền), chạy ổn thì xoá biến này.
     4. Tin gửi không dấu để không bị tính gấp đôi. Đổi nội dung trong `src/lib/sms.ts` thì phải đăng ký lại mẫu với eSMS.
4. Đặt quản trị viên (sau khi người đó đã đăng nhập 1 lần), trong SQL Editor:

```sql
update profiles set is_admin = true where phone = '84xxxxxxxxx';
```

## 2. Vercel (web app)

1. Import repo `xixao` vào https://vercel.com (gói Hobby miễn phí dùng cho thử nghiệm; khi có doanh thu thì chuyển gói Pro).
2. Thêm biến môi trường `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Supabase → Project Settings → API).
3. Bật thông báo đẩy: chạy `npx web-push generate-vapid-keys`, rồi thêm 3 biến:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` và `VAPID_PRIVATE_KEY`: lấy từ lệnh trên.
   - `SUPABASE_SECRET_KEY`: lấy ở Supabase → Project Settings → API Keys → Secret key. Khoá này chỉ dùng ở server, không bao giờ đặt tên bắt đầu bằng `NEXT_PUBLIC_`.
   Thiếu 3 biến này thì app vẫn chạy và thông báo vẫn hiện trong chuông 🔔, chỉ không đẩy ra điện thoại.
4. Bật **hỏi AI về sâu bệnh** (Phase 2): tạo API key tại https://platform.claude.com (mục API Keys), nạp ít tiền, rồi thêm biến `ANTHROPIC_API_KEY` (chỉ ở server, không đặt `NEXT_PUBLIC_`). Thiếu biến này thì app ẩn nút hỏi AI, Sổ tay sâu bệnh vẫn dùng được. Mỗi câu hỏi có ảnh tốn khoảng vài trăm đồng; app giới hạn 10 câu/người/ngày (`AI_DAILY_LIMIT` trong `src/lib/ai.ts`).
5. **Việc chạy mỗi sáng** (0 giờ đêm giờ VN, `0 17 * * *` UTC trong `vercel.json`, để nông dân dậy sớm đã có nhắc việc của ngày mới): đóng tin đã qua ngày, nhắc chủ ruộng chấm sao, nhắc việc mùa vụ hôm nay / ngày mai, rồi gửi thông báo đẩy. Thêm biến `CRON_SECRET` (chuỗi ngẫu nhiên dài, ví dụ tạo bằng `openssl rand -hex 32`); Vercel tự dùng nó khi gọi `/api/cron/hang-ngay`. Cần cả `SUPABASE_SECRET_KEY` ở bước 3.
6. **Thông tin đơn vị vận hành** hiện trên trang Chính sách và Điều khoản: thêm `NEXT_PUBLIC_OPERATOR_NAME` (tên bạn hoặc hộ kinh doanh / công ty) và `NEXT_PUBLIC_OPERATOR_CONTACT` (SĐT hoặc email nhận khiếu nại). Thiếu thì trang hiện chỗ trống trong ngoặc vuông.
7. Deploy. Trên điện thoại, mở link bằng Chrome hoặc Safari rồi chọn **Thêm vào màn hình chính** để dùng như app.

## 3. Lưu ý trước khi mở rộng

- **Pháp lý:** nội dung Chính sách quyền riêng tư (`/chinh-sach`) và Điều khoản (`/dieu-khoan`) viết dựa theo Luật 91/2025/QH15 và Nghị định 356/2025 về bảo vệ dữ liệu cá nhân, nhưng chưa được luật sư xem. Nên nhờ người có chuyên môn đọc lại trước khi mở rộng ngoài xã pilot. Sửa nội dung quan trọng thì tăng `TERMS_VERSION` trong `src/lib/legal.ts`.
- **Xoá tài khoản** cần `SUPABASE_SECRET_KEY` trên Vercel (dùng chung với thông báo đẩy).
- **Lỗi app** được ghi vào bảng `app_errors` và hiện ở cuối Trang quản trị (7 ngày gần nhất). Lỗi phía server xem ở Vercel → Logs.

- **Thời tiết:** đang dùng Open-Meteo gói miễn phí, gói này chỉ cho dùng phi thương mại. Khi app có thu tiền thì phải mua gói API của họ hoặc đổi nguồn khác.
- **Bản đồ:** đang dùng tile OpenStreetMap. Lượng người dùng lớn thì nên dùng nhà cung cấp tile riêng.
- **Thông báo:** Android (Chrome) nhận thông báo đẩy ngay. iPhone chỉ nhận khi đã **Thêm vào màn hình chính** và mở app từ đó (iOS 16.4 trở lên), app có hướng dẫn tại chỗ. Người không bật thông báo vẫn thấy chuông 🔔 khi mở app.

## 4. Chạy pilot (tuần 7–8)

- Đưa người trong nhóm Zalo pilot sang app: gửi link kèm 1 video 1 phút hướng dẫn đăng nhập và đăng tin.
- Mỗi ngày quản trị viên mở **🛡️ Trang quản trị** để:
  - xem **chỉ số chính: % tin tìm được người** và thời gian tìm được người,
  - xem tỉ lệ tin có người liên hệ, tỉ lệ không tới, số sao trung bình,
  - xử lý báo cáo: ẩn tin, khoá tài khoản, hoặc bỏ qua.
- Mục tiêu gợi ý cho 2 tuần pilot: trên 60% tin tìm được người, tỉ lệ không tới dưới 10%.
