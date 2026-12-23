import { Ico } from "@/components/ico";
import type { Metadata } from "next";
import Link from "next/link";
import { OPERATOR, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Chính sách quyền riêng tư, Xì Xào" };

const DATA = [
  ["Số điện thoại", "Đăng nhập bằng mã OTP; hiện cho người dùng khác đã đăng nhập khi họ bấm Gọi / Zalo về tin việc hoặc hồ sơ của bạn. Khi bạn bấm Gọi / Zalo trên một tin việc, bên thuê nhận được tên và số điện thoại của bạn để gọi lại."],
  ["Tên, vai trò, ấp/xã, huyện", "Hiện trên tin việc và hồ sơ để bà con biết ai đăng, ai nhận."],
  ["Vị trí ruộng / nhà (nếu bạn cho phép)", "Xếp việc và người làm theo khoảng cách. Người khác chỉ thấy khoảng cách và nút chỉ đường tới chỗ làm, không thấy vị trí nhà bạn."],
  ["Kinh nghiệm, sở trường, trạng thái, số sao, tỉ lệ đi đúng hẹn", "Giúp chủ ruộng chọn người làm phù hợp."],
  ["Tin việc, lượt nhận việc, lượt gọi / nhắn, đánh giá, báo cáo", "Ghép người làm với chủ ruộng, đo việc có tìm được người không, xử lý lừa đảo."],
  ["Lịch làm, việc bạn tự ghi hẹn ngoài app", "Chỉ bạn xem được, dùng để nhắc bạn tối hôm trước."],
  ["Thửa ruộng, lịch mùa vụ, giá bán, chi phí", "Chỉ bạn xem được, dùng để nhắc việc và tính thu chi."],
  ["Tin bán nông sản, tin cần mua, ảnh hàng, đề nghị giá", "Tin và ảnh hàng ai đã đăng nhập cũng xem được. Đề nghị giá chỉ hai bên mua bán (và quản trị viên khi xử lý báo cáo) xem được. Giá đã chốt được gộp lại, không kèm tên, để tính bảng giá chung trên chợ."],
  ["Giá bạn báo ở mục Giá nông sản", "Bà con chỉ thấy giá, giống và tên xã, không thấy tên hay số điện thoại của bạn. Giá được gộp với giá của người khác để ra giá tham khảo. Bạn xoá được giá mình báo; xoá tài khoản thì giá của bạn bị xoá hết."],
  ["Bài, ảnh và bình luận trên Bảng tin xóm", "Ai đã đăng nhập cũng xem được, kèm tên và xã của bạn. Câu hỏi đã giải quyết được lưu vào Sổ tay nhà nông (câu hỏi không kèm tên người hỏi, câu trả lời ghi tên người trả lời) và vẫn giữ trong sổ tay khi bạn xoá bài gốc. Xoá tài khoản thì ảnh của bạn bị xoá hết."],
  ["Hồ sơ thương lái: loại hàng mua, xe, cách trả tiền, giấy phép / MST", "Giúp chủ ruộng biết ai đang mua và tin tưởng hơn."],
  ["Câu hỏi gửi AI về sâu bệnh", "Ảnh chỉ gửi đi để trả lời rồi bỏ, không lưu. Câu hỏi và câu trả lời được lưu để bạn xem lại."],
  ["Thông tin thiết bị để gửi thông báo", "Gửi thông báo đẩy khi bạn bật. Tắt trong Hồ sơ bất cứ lúc nào."],
];

const PROCESSORS = [
  ["Supabase", "lưu dữ liệu và đăng nhập (máy chủ ở Singapore)"],
  ["Vercel", "chạy ứng dụng web"],
  ["Nhà cung cấp SMS tại Việt Nam", "gửi mã OTP tới số điện thoại của bạn"],
  ["Anthropic", "trả lời câu hỏi sâu bệnh có ảnh (chỉ khi bạn dùng mục Hỏi AI)"],
  ["Open-Meteo, OpenStreetMap", "thời tiết và bản đồ; nhận toạ độ ruộng khi bạn mở các mục này"],
];

export default function PrivacyPage() {
  return (
    <article className="flex flex-col gap-4 pb-8 leading-relaxed">
      <Link href="/" className="back"><Ico e="←" /> Xì Xào</Link>
      <h1 className="text-3xl font-extrabold text-brand">Chính sách quyền riêng tư</h1>
      <p className="text-stone-600">Phiên bản {TERMS_VERSION}. Áp dụng theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.</p>

      <h2 className="mt-2 text-xl font-bold">Ai giữ dữ liệu của bạn</h2>
      <p>{OPERATOR.name} vận hành Xì Xào và chịu trách nhiệm về dữ liệu cá nhân trong app. Liên hệ: {OPERATOR.contact}.</p>

      <h2 className="mt-2 text-xl font-bold">Xì Xào thu thập gì, để làm gì</h2>
      <ul className="flex flex-col gap-2">
        {DATA.map(([what, why]) => (
          <li key={what} className="rounded-2xl bg-stone-50 p-3">
            <b className="block">{what}</b>
            {why}
          </li>
        ))}
      </ul>
      <p>Xì Xào không bán dữ liệu của bạn và không dùng để quảng cáo.</p>

      <h2 className="mt-2 text-xl font-bold">Bên xử lý dữ liệu giúp Xì Xào</h2>
      <ul className="list-disc pl-5">
        {PROCESSORS.map(([who, what]) => (
          <li key={who}>
            <b>{who}</b>: {what}
          </li>
        ))}
      </ul>
      <p>Một số bên ở ngoài Việt Nam, nên dữ liệu có thể được chuyển ra nước ngoài để xử lý cho các mục đích trên.</p>

      <h2 className="mt-2 text-xl font-bold">Giữ trong bao lâu</h2>
      <p>Dữ liệu được giữ khi tài khoản còn dùng. Khi bạn xoá tài khoản, hồ sơ, tin việc, thửa ruộng, đánh giá và thông báo của bạn bị xoá ngay. Nhật ký lỗi kỹ thuật tự xoá sau 60 ngày.</p>

      <h2 className="mt-2 text-xl font-bold">Quyền của bạn</h2>
      <ul className="list-disc pl-5">
        <li>Xem và sửa thông tin trong mục <b>Hồ sơ</b>.</li>
        <li>Tắt thông báo, bỏ vị trí bất cứ lúc nào.</li>
        <li>
          <b>Xoá tài khoản</b> ở cuối trang Hồ sơ: xoá vĩnh viễn, không khôi phục được.
        </li>
        <li>Rút lại sự đồng ý, hỏi về dữ liệu của mình, hoặc khiếu nại: liên hệ {OPERATOR.contact}.</li>
      </ul>

      <p className="mt-4">
        Xem thêm <Link href="/dieu-khoan" className="text-brand underline">Điều khoản sử dụng</Link>.
      </p>
    </article>
  );
}
