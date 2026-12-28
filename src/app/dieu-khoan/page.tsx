import { Ico } from "@/components/ico";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalList, LegalSection } from "@/components/legal";
import { CONTACT_TEXT, OPERATOR_TEXT, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Điều khoản sử dụng, Xì Xào" };

export default function TermsPage() {
  return (
    <article className="flex flex-col gap-4 pb-8 leading-relaxed">
      <Link href="/" className="back"><Ico e="←" /> Xì Xào</Link>
      <h1 className="text-3xl font-extrabold text-brand">Điều khoản sử dụng</h1>
      <p className="text-stone-600">Phiên bản {TERMS_VERSION}.</p>
      <p>
        Đây là thoả thuận giữa bạn và Xì Xào. Bạn đánh dấu đồng ý lúc đăng nhập thì các điều này có hiệu lực, cùng với{" "}
        <Link href="/chinh-sach" className="text-brand underline">Chính sách quyền riêng tư</Link>.
      </p>

      <LegalSection title="1. Xì Xào làm gì, không làm gì">
        <p>
          Xì Xào là nơi bà con đăng tin và tìm thấy nhau: thuê người, tìm việc, thuê máy, mua bán nông sản, tìm xe chở, coi giá vật tư, hỏi đáp chuyện đồng áng.
        </p>
        <p>
          Xì Xào không thuê người, không mua bán hàng, không chở hàng và không giữ tiền của ai. Tiền công, giá hàng, giá chở do hai bên tự thoả thuận và trả trực tiếp cho nhau.
        </p>
      </LegalSection>

      <LegalSection title="2. Tài khoản">
        <LegalList
          items={[
            "Bạn từ đủ 18 tuổi, dùng số điện thoại của chính mình và khai đúng sự thật.",
            "Không đưa mã đăng nhập cho người khác. Xì Xào không bao giờ gọi điện hỏi mã.",
            "Thấy có người dùng tài khoản của mình thì báo Xì Xào ngay.",
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Khi đăng tin">
        <LegalList
          items={[
            "Chỉ đăng chuyện thật, ảnh của mình hoặc ảnh mình được phép dùng.",
            "Ghi rõ việc gì, ngày nào, bao nhiêu tiền, hàng loại gì, bao nhiêu ký.",
            "Đăng giúp người khác thì phải hỏi ý họ trước.",
            "Bài và ảnh vẫn là của bạn. Bạn cho phép Xì Xào hiện chúng trong app để app hoạt động, cho tới khi bạn xoá. Phần đã lưu vào Sổ tay nhà nông thì theo mục 7 của Chính sách quyền riêng tư.",
          ]}
        />
      </LegalSection>

      <LegalSection title="4. Không được làm">
        <LegalList
          items={[
            "Lừa đảo, giả làm người khác, đòi tiền cọc giữ chỗ làm hoặc phí giới thiệu việc.",
            "Bán hàng cấm, thuốc bảo vệ thực vật ngoài danh mục cho phép, hàng giả, hàng không rõ nguồn gốc.",
            "Thuê người chưa đủ tuổi lao động, ép làm, giữ giấy tờ hoặc quỵt tiền công.",
            "Chửi bới, bôi nhọ, tung tin sai, đăng thông tin riêng của người khác.",
            "Lấy số điện thoại trong app để quảng cáo, đòi nợ hoặc bán lại.",
            "Phá app, dùng máy tự động để lấy thông tin.",
          ]}
        />
      </LegalSection>

      <LegalSection title="5. Thuê người và đi làm">
        <LegalList
          items={[
            "Hai bên thống nhất trước việc làm, ngày giờ, tiền công, cơm nước, ngày trả tiền.",
            "Người thuê lo chỗ làm an toàn, nói rõ việc nguy hiểm như phun thuốc, leo cao, chạy máy, và trả đủ tiền công đúng hẹn.",
            "Người làm đã hẹn mà không đi được thì vào Lịch làm, bấm “Không đi được nữa” sớm. Không tới mà không báo có thể bị ghi vào tỉ lệ đi đúng hẹn.",
          ]}
        />
      </LegalSection>

      <LegalSection title="6. Mua bán nông sản">
        <LegalList
          items={[
            "Người bán tả đúng hàng, đúng số lượng, đúng ngày thu. Chỉ ghi VietGAP, hữu cơ hay chứng nhận khác khi có giấy còn hạn.",
            "Nhật ký phân, thuốc phải ghi đúng. Không bán hàng chưa đủ ngày cách ly.",
            "Người mua trả đúng giá đã chốt, không ép giá lúc cân khi hàng đúng như đã nói.",
            "Hai bên nên ghi rõ giá, loại hàng, cách cân, tiền cọc và cách trả tiền trước khi giao.",
            "Giá, số ký, số tiền hai bên ghi trên app là ghi chép giúp nhớ. Chỉ bấm “Đúng rồi” hay “Nhận đủ rồi” khi đã xem kỹ. Ảnh trả tiền phải là ảnh thật.",
            "Ghi tên, số điện thoại của người bán ngoài app thì chỉ dùng để nhớ đơn của mình.",
            "Chứng nhận, nhật ký và giấy phép trên app do người dùng tự khai. Xì Xào chưa kiểm định. Người mua nên xem hàng và xem giấy trước khi trả tiền.",
            "Trang đặt hàng của Con em xa cũng theo các điều này. Người mở trang chịu trách nhiệm giao hàng cho người đặt.",
          ]}
        />
      </LegalSection>

      <LegalSection title="7. Đại lý bán vật tư">
        <LegalList
          items={[
            "Đại lý chịu trách nhiệm về hàng mình bán, giá, công dụng và hình đã đăng. Công dụng phải ghi đúng như trên nhãn, không hứa quá sự thật.",
            "Chỉ đăng hàng được phép bán. Thuốc bảo vệ thực vật chỉ hiện cho bà con sau khi đại lý gửi giấy đủ điều kiện buôn bán còn hạn. Quản trị viên coi ảnh giấy, việc này không thay cho kiểm tra của cơ quan nhà nước.",
            "Giấy hết hạn hoặc bị thu hồi thì đại lý phải ngừng đăng thuốc và báo Xì Xào.",
            "Xì Xào không bán, không giao hàng, không giữ tiền và không bảo đảm hàng thật. Người mua coi nhãn, hạn dùng, xin hóa đơn trước khi trả tiền.",
            "Tên và số điện thoại của người đã gọi chỉ dùng để trả lời việc mua hàng đó.",
            "Đại lý ghi tên, số điện thoại của khách và người chở vào sổ thì chỉ dùng để bán hàng, giao hàng, tính tiền với chính người đó. Khách đòi bỏ thì đại lý phải bỏ.",
            "Số trong kho, tiền còn thiếu là do đại lý tự ghi. Hai bên có sổ riêng hay giấy tờ thì coi lại với nhau, Xì Xào không đứng ra phân xử.",
            "Chỉ ghi “đã mua” khi có mua thật. Đại lý không nhờ người khen khống.",
          ]}
        />
      </LegalSection>

      <LegalSection title="8. Tìm xe chở hàng">
        <LegalList
          items={[
            "Chủ hàng và người có xe tự thoả thuận giá, giờ, đường đi, cách trả tiền. Giá app hiện chỉ để tham khảo.",
            "Người chở phải có bằng lái và giấy tờ xe theo luật, chở đúng tải, giữ hàng cẩn thận. Chở thuê cần giấy phép gì thì người chở phải có.",
            "Chủ hàng nói đúng loại hàng, số ký và không gửi hàng cấm. Hai bên thoả thuận trước ai chịu khi hàng hư, mất.",
          ]}
        />
      </LegalSection>

      <LegalSection title="9. Vần công, việc chung và Nhà mình">
        <p>
          Sổ vần công, số tiền góp việc chung và sổ thu chi chỉ là ghi chép giúp nhớ. Hai bên ghi khác nhau thì tự đối chiếu với nhau. Khi mời người nhà vào xem ruộng, bạn tự chọn người mình tin.
        </p>
      </LegalSection>

      <LegalSection title="10. Thông tin để tham khảo">
        <p>
          Giá, thời tiết, độ mặn, cảnh báo sâu bệnh, ngày thu, lời lỗ, sổ tay, câu trả lời của AI và kinh nghiệm bà con đều có thể sai. Trước khi phun thuốc, hãy đọc nhãn và hỏi cán bộ khuyến nông. Huy hiệu Nông dân giỏi không phải bằng cấp chuyên môn.
        </p>
      </LegalSection>

      <LegalSection title="11. Chấm sao">
        <p>
          Chỉ chấm người bạn đã làm việc, mua bán hoặc chở hàng cùng, và viết đúng sự thật. Không nhờ người chấm khống, không doạ chấm xấu để ép giá. Thấy nhận xét sai thì báo Xì Xào xem lại.
        </p>
      </LegalSection>

      <LegalSection title="12. Tranh chấp, báo cáo và xử lý vi phạm">
        <LegalList
          items={[
            "Thấy tin sai hoặc lừa đảo, bấm “Báo tin xấu” hoặc liên hệ theo mục 15. Bị lừa tiền hoặc bị doạ thì báo công an ngay.",
            "Hai bên tranh chấp thì thương lượng trước. Xì Xào có thể cung cấp thông tin trong app theo quy định của pháp luật, nhưng không phân xử thay toà án.",
            "Xì Xào có thể ẩn tin, gỡ huy hiệu hoặc khoá tài khoản vi phạm. Bạn hỏi lý do thì được trả lời.",
            "Bạn thấy bị xử lý oan thì gửi khiếu nại theo mục 15. Xì Xào trả lời trong 7 ngày làm việc.",
          ]}
        />
      </LegalSection>

      <LegalSection title="13. Trách nhiệm của mỗi bên">
        <p>
          Người đăng tin chịu trách nhiệm về tin của mình. Hai bên chịu trách nhiệm về thoả thuận với nhau. Xì Xào chịu trách nhiệm về lỗi của mình theo pháp luật, và không điều nào ở đây làm mất quyền mà pháp luật đã cho bạn.
        </p>
        <p>
          Xì Xào cố gắng giữ app chạy ổn, nhưng có lúc app phải tạm dừng để sửa. Việc quan trọng thì bạn nên ghi thêm ở chỗ khác.
        </p>
      </LegalSection>

      <LegalSection title="14. Phí, thay đổi và ngừng dùng">
        <LegalList
          items={[
            "Hiện nay Xì Xào không thu phí. Nếu sau này có phí, Xì Xào báo trước và chỉ thu khi bạn đồng ý.",
            "Điều khoản thay đổi quan trọng thì Xì Xào đổi số phiên bản ở đầu trang này và hỏi lại bạn ở lần đăng nhập sau.",
            "Bạn xoá tài khoản lúc nào cũng được trong mục Hồ sơ. Việc hoặc đơn đã hẹn thì vẫn phải giữ lời.",
          ]}
        />
      </LegalSection>

      <LegalSection title="15. Luật áp dụng và liên hệ">
        <p>
          Điều khoản này theo pháp luật Việt Nam. Tranh chấp với Xì Xào mà không tự giải quyết được thì đưa ra toà án có thẩm quyền tại Việt Nam.
        </p>
        <p>{OPERATOR_TEXT} {CONTACT_TEXT}</p>
      </LegalSection>
    </article>
  );
}
