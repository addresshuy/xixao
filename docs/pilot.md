# Đưa Xì Xào lên mạng cho pilot

Hướng dẫn cho Sprint 5: chạy thử với một xã pilot, đo chỉ số chính, xử lý báo cáo.

## 1. Supabase (database, đăng nhập)

1. Tạo project tại https://supabase.com, chọn **Region: Southeast Asia (Singapore)** cho nhanh.
2. Chạy lần lượt các file trong `supabase/migrations/` (0001 → mới nhất), bằng một trong hai cách:
   - **SQL Editor:** dán và chạy từng file theo đúng thứ tự số.
   - **CLI:** `npx supabase link --project-ref <mã project>` rồi `npx supabase db push`.
3. **Authentication → Sign In / Providers → Phone**, bật Phone.
   - Lúc thử: thêm **Test phone numbers** (ví dụ `84912345678=123456`) để không tốn tiền SMS.
   - Lúc pilot thật: cần nhà cung cấp SMS. Supabase có sẵn Twilio, Vonage, MessageBird, Textlocal. Muốn dùng nhà mạng Việt Nam (eSMS, SpeedSMS...) thì dùng **Send SMS Hook**: https://supabase.com/docs/guides/auth/auth-hooks/send-sms-hook
   - Tin OTP gửi về Việt Nam thường phải đăng ký brandname với nhà cung cấp, nên làm sớm vì mất vài ngày.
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
5. Deploy. Trên điện thoại, mở link bằng Chrome hoặc Safari rồi chọn **Thêm vào màn hình chính** để dùng như app.

## 3. Lưu ý trước khi mở rộng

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
