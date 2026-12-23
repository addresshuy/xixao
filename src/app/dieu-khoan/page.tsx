import { Ico } from "@/components/ico";
import type { Metadata } from "next";
import Link from "next/link";
import { OPERATOR, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Điều khoản sử dụng, Xì Xào" };

const RULES = [
  ["Xì Xào làm gì", "Xì Xào giúp chủ ruộng và người làm, đội máy ở gần nhau tìm thấy nhau. Xì Xào không thuê người, không trả công thay, không giữ tiền của ai. Tiền công, giờ giấc, an toàn lao động do hai bên tự thoả thuận."],
  ["Thông tin thật", "Dùng số điện thoại của chính bạn, ghi đúng loại việc, ngày, tiền công. Tin sai sự thật có thể bị ẩn."],
  ["Không lừa đảo", "Không đòi tiền cọc, phí giữ chỗ, phí giới thiệu. Gặp trường hợp này hãy bấm Báo tin xấu. Tài khoản lừa đảo bị khoá."],
  ["Giữ lời", "Đã hẹn mà không đi được thì vào Lịch làm, bấm “Không đi được nữa” sớm. Chủ ruộng có thể đánh dấu Không tới, hồ sơ sẽ hiện tỉ lệ đi đúng hẹn."],
  ["Chợ nông sản", "Xì Xào chỉ giúp người bán và người mua gặp nhau. Xì Xào không mua bán, không giữ tiền, không kiểm định hàng. Giá, cân, chất lượng, cách trả tiền do hai bên tự thoả thuận; nên ghi rõ thoả thuận chất lượng trong đề nghị. Chứng nhận (VietGAP, hữu cơ...) do người bán tự khai, người mua nên xin xem giấy. Đã chốt đơn thì giữ lời: không ép giá lúc cân, không bán hàng kém chất lượng như hàng tốt."],
  ["Bảng tin xóm", "Chỉ đăng chuyện thật, ảnh mình chụp. Không chửi bới, không lừa đảo, không quảng cáo thuốc, không đăng số tài khoản. Câu trả lời và bài “Kinh nghiệm bà con” là kinh nghiệm riêng của người viết, không phải khuyến cáo chính thức; làm theo thì tự cân nhắc, dùng thuốc phải đọc kỹ nhãn. Câu hỏi được người hỏi chọn “đã giải quyết” sẽ lưu vào Sổ tay nhà nông kèm tên người trả lời. Ai chỉ sai gây hại có thể bị gỡ bài, gỡ huy hiệu hoặc khoá tài khoản."],
  ["Đánh giá công bằng", "Chỉ chấm sao người đã làm cho bạn, ghi nhận xét đúng sự thật, không xúc phạm."],
  ["Thông tin sâu bệnh và AI", "Sổ tay sâu bệnh và câu trả lời của AI chỉ để tham khảo, có thể sai. Trước khi phun thuốc hãy đọc kỹ nhãn thuốc và hỏi cán bộ khuyến nông hoặc đại lý vật tư."],
  ["Thời tiết, giá, thu chi", "Chỉ là ước tính để tham khảo, không phải cam kết."],
  ["Khoá tài khoản", "Quản trị viên có thể ẩn tin hoặc khoá tài khoản vi phạm các điều trên."],
];

export default function TermsPage() {
  return (
    <article className="flex flex-col gap-4 pb-8 leading-relaxed">
      <Link href="/" className="back"><Ico e="←" /> Xì Xào</Link>
      <h1 className="text-3xl font-extrabold text-brand">Điều khoản sử dụng</h1>
      <p className="text-stone-600">Phiên bản {TERMS_VERSION}. Đơn vị vận hành: {OPERATOR.name}.</p>
      <ol className="flex flex-col gap-3">
        {RULES.map(([title, body], i) => (
          <li key={title} className="rounded-2xl bg-stone-50 p-3">
            <b className="block">
              {i + 1}. {title}
            </b>
            {body}
          </li>
        ))}
      </ol>
      <p>
        Khi dùng Xì Xào, bạn đồng ý với các điều trên và <Link href="/chinh-sach" className="text-brand underline">Chính sách quyền riêng tư</Link>.
        Thắc mắc hoặc khiếu nại: {OPERATOR.contact}.
      </p>
    </article>
  );
}
