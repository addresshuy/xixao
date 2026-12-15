# Dữ liệu mẫu (demo)

Để xem app như khi đã có bà con dùng thật: 9 người ở quanh Ấp Mỹ Thuận (xã Mỹ Thuận, Hòn Đất), đủ 4 vai trò.

| SĐT đăng nhập | Người | Vai trò | Xem gì |
|---|---|---|---|
| 0901000001 | Chú Bảy Lợi | Chủ ruộng, Nông dân giỏi | 4 thửa (lúa, xoài, rau muống, khoai lang sắp thu), chi phí, tin việc có người nhận, đăng bán, thương lái gửi giá, ấp, vần công, Nhà mình, đăng giúp bà Năm |
| 0901000002 | Cô Sáu Hạnh | Chủ ruộng | Cải bị sâu tơ, mít, thanh long (cây khác), tin đổi công, đã bán 1 lô cải |
| 0901000003 | Anh Tư Hùng | Người làm | Trạng thái "rảnh tay", việc đã nhận / chờ chọn, sổ thu chi, được chấm sao |
| 0901000004 | Chị Út Mai | Người làm | Được chọn đi đào khoai, nhóm nhận khoán |
| 0901000005 | Đội máy Năm Phát | Đội dịch vụ | Máy gặt, drone, máy cày; tiền làm máy, dầu, sửa máy |
| 0901000006 | Ba Tân (vựa trái cây) | Thương lái | 3 tin cần mua, giá đã gửi / đã chốt / đã thu, lời lỗ từng lô |
| 0901000007 | Minh (con chú Bảy) | Thương lái (con em xa) | Nhà mình: xem ruộng ba, góp tiền, trang Đặt hàng nhà mình có 2 đơn |

0901000008 (Chú Chín Đen) và 0901000009 (Bà Hai Lành) là hàng xóm cho bảng tin, giá, báo nhanh; không cần đăng nhập.

Mã OTP: `123456`. Trên Supabase thật phải thêm các số `84901000001=123456, …` vào **Authentication → Sign In / Providers → Phone → Test Phone Numbers and OTPs**.

## Chạy

```bash
psql "$DB_URL" -f supabase/demo/seed.sql   # tạo (chạy lại = xoá cũ, tạo mới theo ngày hôm nay)
psql "$DB_URL" -f supabase/demo/xoa.sql    # xoá hết dữ liệu mẫu, không đụng người dùng thật
```

Mọi dòng mẫu gắn với tài khoản có id `d0000000-0000-4000-8000-…`, nên xoá tài khoản là xoá theo hết.
Vị trí tâm (`lat0`, `lng0` trong seed.sql) đặt gần vị trí tài khoản quản trị để mục "Gần tôi" thấy được.
