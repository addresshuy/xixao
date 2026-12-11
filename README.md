# Xì Xào

Kết nối **chủ ruộng** với **người lao động** và **đội dịch vụ** (máy gặt, drone phun thuốc, máy cày) ở gần nhà, theo mùa vụ.

Web app mobile-first (PWA): Next.js 16 + Supabase + Tailwind CSS 4.

## Tiến độ Phase 1

| Sprint | Nội dung | User story | Trạng thái |
|---|---|---|---|
| 1 | Đăng nhập SĐT, chọn vai trò, hồ sơ | US-01, US-02, US-03 | ✅ Đã có code |
| 2 | Đăng việc, đánh dấu "Đã đủ người" | US-04, US-05 | ✅ Đã có code |
| 3 | Việc gần tôi, nút Gọi / Nhắn Zalo, tìm đội máy | US-06, US-07, US-08 | ✅ Đã có code |
| 4 | Đánh giá sao, báo cáo tin / người, trang quản trị (ẩn tin, khoá tài khoản), số liệu pilot | US-09, US-10 | ✅ Đã có code |
| + | Ruộng của tôi: thửa, loại cây, ngày thu hoạch, kế hoạch mùa vụ, cảnh nông trại | thêm theo yêu cầu | ✅ Đã có code |
| + | Giá hôm nay, sản lượng dự kiến, tổng tiền; trạng thái nhà nông (tự ẩn sau 24 giờ) | thêm theo yêu cầu | ✅ Đã có code |
| + | Chi phí từng thửa (thuê người, giống, phân, thuốc, xăng bơm nước, công nhà) và tiền lời; 2 nhân vật nông dân | thêm theo yêu cầu | ✅ Đã có code |
| + | Người lao động: trạng thái tìm việc vui (tự ẩn 24 giờ), số năm kinh nghiệm, sở trường; chủ ruộng tìm "Người làm gần tôi" (đang rảnh lên trước) | thêm theo yêu cầu | ✅ Đã có code |
| + | Nhận việc và chọn người: nút "Tôi nhận việc này", chủ ruộng thấy cả người chỉ gọi điện, Chọn / Để sau, đủ người tự đóng tin, nhắc trùng lịch, tối đa 5 việc chờ, "Không tới" và tỉ lệ đi đúng hẹn; sao chỉ cho người được chọn | thêm theo yêu cầu | ✅ Đã có code |
| + | Thông báo (US-11): chuông trong app + thông báo đẩy trên điện thoại khi có việc mới gần nhà (đúng kỹ năng, trong bán kính tự chọn), có người nhận việc, được chọn, đủ người, người rút | US-11 | ✅ Đã có code |
| + | Giống cây; danh sách việc có ô tích; gộp nhiều việc vào 1 tin; thời tiết và lời nhắc tưới, che chắn | thêm theo yêu cầu | ✅ Đã có code |

Database schema cho cả Phase 1 đã có sẵn trong `supabase/migrations/0001_init.sql`.

## Chạy thử nhanh với Supabase cục bộ (cần Docker)

```bash
export SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN=dummy
npx supabase start          # tự chạy migration
cp .env.example .env.local  # điền API_URL và PUBLISHABLE_KEY mà lệnh trên in ra
npm install && npm run dev
```

Đăng nhập bằng SĐT thử nghiệm `0912 345 678` hoặc `0987 654 321`, mã OTP là `123456` (cấu hình trong `supabase/config.jsonc`, không gửi SMS thật).

## Chạy với Supabase thật

1. Tạo project miễn phí tại https://supabase.com
2. Vào **SQL Editor**, dán và chạy lần lượt các file trong `supabase/migrations/` theo thứ tự số (hoặc `npx supabase db push`)
3. Vào **Authentication → Sign In / Providers → Phone**, bật Phone. Khi đang phát triển, thêm **Test phone numbers** (ví dụ `84912345678=123456`) để không tốn tiền SMS
4. Sao chép `.env.example` thành `.env.local` rồi điền URL và Publishable key (Project Settings → API)
5. Chạy:

```bash
npm install
npm run dev
```

Mở http://localhost:3000 trên điện thoại hoặc dùng chế độ mobile của trình duyệt.

## Cấu trúc

```
src/
  app/
    page.tsx            Trang giới thiệu
    dang-nhap/          Đăng nhập bằng SĐT + mã OTP (US-01)
    chon-vai-tro/       Chủ ruộng / Người lao động / Đội dịch vụ (US-01)
    ho-so/              Hồ sơ theo vai trò (US-02, US-03)
    trang-chu/          Màn hình chính; người lao động và đội máy thấy việc gần mình (US-06)
    dang-viec/          Chủ ruộng đăng việc, ghi chú bằng giọng nói (US-04)
    viec-cua-toi/       Tin đã đăng, nút "Đã đủ người" / "Đã làm xong" (US-05)
    doi-dich-vu/        Chủ ruộng tìm đội máy gần mình (US-08)
    ruong-cua-toi/      Thửa ruộng, kế hoạch mùa vụ, nút "Tìm người" cho từng việc
    lien-he/            Ghi lại lượt bấm Gọi / Nhắn Zalo để đo match rate (US-07)
    manifest.ts         PWA manifest
  lib/
    constants.ts        Vai trò, kỹ năng, loại máy, chuẩn hoá SĐT
    crops.ts            Lịch mùa vụ mẫu theo loại cây (mức tham khảo)
    plots.ts            Tiến độ thửa, việc sắp tới
    farm-scene.ts       Vẽ cảnh nông trại isometric (SVG) từ các thửa
    money.ts            Định dạng tiền, ước tính số ký, đọc giá kiểu "10 ngàn"
    moods.ts            Danh sách trạng thái nhà nông
    costs.ts            Loại chi phí, tổng chi, tách công nhà
    specialties.ts      Sở trường người làm, nhãn sao và kinh nghiệm
    variety.ts          Giống cây của thửa
    weather.ts          Thời tiết Open-Meteo và lời nhắc (gói miễn phí chỉ dùng phi thương mại)
    geo.ts              Khoảng cách, xếp việc theo độ gần
    supabase/           Supabase client cho browser và server
  proxy.ts              Làm mới session, chặn trang khi chưa đăng nhập
supabase/migrations/    Schema database và Row Level Security
```

## Deploy

Đẩy repo lên Vercel, thêm 2 biến môi trường như trong `.env.example`, rồi deploy. Hướng dẫn đầy đủ cho pilot (SMS thật, đặt quản trị viên, theo dõi số liệu): [docs/pilot.md](docs/pilot.md).
