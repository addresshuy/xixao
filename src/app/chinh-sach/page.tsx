import { Ico } from "@/components/ico";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalList, LegalSection } from "@/components/legal";
import { CONTACT_TEXT, OPERATOR_TEXT, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Chính sách quyền riêng tư, Xì Xào" };

const LOGGED_IN = "Bà con đã đăng nhập";

// [thông tin, dùng để làm gì, ai xem được]. Sửa tính năng thì sửa bảng này cho khớp.
const DATA = [
  ["Số điện thoại", "Đăng nhập, để người khác gọi hoặc nhắn Zalo cho bạn.", LOGGED_IN],
  ["Tên, vai trò, ấp, xã, huyện", "Cho biết ai đăng, ai nhận.", LOGGED_IN],
  ["Tay nghề, máy móc, xe, số sao, nhận xét, tỉ lệ đi đúng hẹn, trạng thái", "Giúp chọn người phù hợp.", LOGGED_IN],
  ["Vị trí trong hồ sơ", "Xếp tin gần bạn lên trước, xem thời tiết.", "Màn hình app chỉ hiện khoảng cách. Đọc thêm mục 3"],
  ["Tin việc, tin bán, tin cần mua, chuyến xe, kèm vị trí của tin", "Để hai bên tìm thấy nhau và chỉ đường tới chỗ làm, chỗ lấy hàng.", LOGGED_IN],
  ["Nhận việc, trả giá, nhận chở", "Để hai bên chốt với nhau. Giá đã chốt được gộp lại, không kèm tên, để tính giá chung trên chợ.", "Hai bên liên quan"],
  ["Lượt bấm Gọi, Zalo", "Biết ai đã liên hệ để được chấm sao, chống lừa đảo. Khi bạn bấm Gọi hay Zalo trên một tin việc, bên thuê nhận được tên và số điện thoại của bạn để gọi lại.", "Hai bên liên quan"],
  ["Lượt gọi về tin bán, tin cần mua, chuyến xe", "Hỏi bạn đã chốt giá chưa, nhắc bạn ghi đơn. Người được gọi nhận tên và số điện thoại của bạn để gọi lại.", "Hai bên liên quan"],
  ["Đơn mua bán: giá đã chốt, từng lần cân, lịch sử sửa số ký, từng lần trả tiền", "Để hai bên ghi giống nhau, biết còn thiếu bao nhiêu. Giá đã chốt được gộp lại, không kèm tên, để tính giá chung trên chợ.", "Người mua và người bán trong đơn. Tiền xe, tiền bốc xếp người mua ghi thì chỉ người mua thấy"],
  ["Ảnh trả tiền: ảnh chuyển khoản, tiền mặt, giấy ký nhận", "Làm bằng chứng đã trả tiền.", "Người mua và người bán trong đơn"],
  ["Lô hàng, chuyến chở bạn tự ghi ngoài app, kèm tên và số điện thoại của người kia", "Nhớ mua của ai, chở cho ai, tính thu chi.", "Chỉ bạn"],
  ["Giờ bắt đầu, làm chừng bao lâu", "Báo khi hai việc trong ngày trùng giờ hoặc sát giờ.", "Chỉ bạn. Giờ hẹn chở hàng thì chủ hàng cũng thấy"],
  ["Lịch làm, việc bạn tự ghi hẹn ngoài app", "Nhắc bạn tối hôm trước, tính tiền công đã nhận.", "Chỉ bạn. Việc trên app thì bên thuê thấy bạn đã gọi, đã hẹn"],
  ["Thửa ruộng, lịch mùa vụ", "Nhắc việc, tính ngày thu.", "Bạn và người nhà bạn đã mời"],
  ["Thu chi", "Tính lời lỗ.", "Bạn. Riêng chi phí từng thửa thì người nhà bạn đã mời cũng xem được"],
  ["Nhật ký phân, thuốc", "Tính ngày cách ly, cho người mua biết hàng được chăm thế nào.", "Bạn. Khi ghi, ô cho người mua xem đang chọn sẵn; để nguyên thì lần ghi đó hiện trên tin bán của thửa, không muốn thì bỏ dấu"],
  ["Giống lấy ở đâu, trồng lại vụ thứ mấy, bao nhiêu ký, hình giống, hình ruộng theo ngày", "Cho người mua biết hàng từ giống nào, trồng ra sao.", "Ai xem tin bán của bạn cũng thấy phần giống và hình ruộng để cho xem. Hình nào không muốn thì tắt hoặc xoá"],
  ["Ruộng sắp thu hoạch, khi bạn bật chia sẻ", "Để chợ, bách hoá hỏi mua trước.", "Chợ, bách hoá thấy tên, số điện thoại, xã, ngày thu, sản lượng. Người có xe chỉ thấy số gộp theo xã"],
  ["Bài, ảnh, bình luận trên Bảng tin xóm, Báo nhanh", "Hỏi đáp, báo tin trong xóm.", LOGGED_IN],
  ["Giá nông sản, giá phân thuốc bạn báo", "Tính giá tham khảo.", "Bà con thấy giá và tên xã, không thấy tên bạn"],
  ["Sổ vần công, nhóm vần công", "Nhớ ai còn thiếu công ai.", "Người trong sổ, trong nhóm"],
  ["Bà con biết nhà, Việc chung", "Giới thiệu người quen, rủ nhau làm việc xóm.", "Bà con đã đăng nhập, hoặc bà con cùng ấp, cùng xã tuỳ việc"],
  ["Giấy phép, mã số thuế, khi người mua tự khai", "Giúp người bán yên tâm hơn.", LOGGED_IN],
  ["Cửa hàng của đại lý: địa chỉ, giờ mở cửa, các món đang bán, hình, giá", "Cho bà con chọn đại lý, xem hàng và giá.", LOGGED_IN],
  ["Ảnh, số giấy đủ điều kiện bán thuốc của đại lý; link Google Sheet đại lý đã dùng", "Kiểm tra giấy trước khi cho hiện thuốc; lấy lại bảng hàng lần sau.", "Chỉ đại lý và quản trị viên. Bà con chỉ thấy có giấy hay không và hạn tới ngày nào"],
  ["Lượt bấm Gọi, Zalo cho đại lý, món đang hỏi", "Để đại lý gọi lại. Đại lý nhận tên, số điện thoại, xã của bạn.", "Bạn và đại lý"],
  ["Kho hàng, giá nhập, sổ bán hàng, chuyến giao của đại lý", "Trừ kho, tính tiền còn thiếu, nhắc đơn cần giao.", "Chỉ đại lý đó. Bà con chỉ thấy còn hàng hay hết hàng"],
  ["Tên, số điện thoại, chỗ giao hàng của khách và người chở do đại lý tự ghi", "Để đại lý gọi giao hàng, nhớ ai còn thiếu tiền.", "Chỉ đại lý đó. Đăng tìm xe thì người có xe thấy món hàng, chỗ lấy, chỗ giao, không thấy tên và số của khách"],
  ["Bạn đã mua ở đại lý nào, ưng hay chưa, có hóa đơn không", "Đếm số người mua, số người khen.", "Bà con chỉ thấy số người, không thấy tên bạn"],
  ["Loại cây, ngày trồng của các thửa quanh đại lý", "Cho đại lý biết tuần tới quanh đây chừng bao nhiêu thửa cần phân.", "Đại lý chỉ thấy số thửa theo loại cây, từ 3 thửa trở lên, không thấy tên hay chỗ ở"],
  ["Nơi thu mua: chợ đầu mối, siêu thị, bách hoá hay vựa lớn, bán hàng cho chợ nào, giá đang mua, chỗ nhận hàng, giờ nhận", "Cho chủ ruộng biết bán cho ai, chở tới đâu.", LOGGED_IN],
  ["Lời chào hàng: giá muốn bán, số ký, hình lô hàng, thửa ruộng, ngày hẹn coi, kết quả kiểm hàng", "Cho nơi mua biết hàng ra sao rồi hai bên chốt giá.", "Chỉ bạn và nơi mua bạn chào. Có chọn thửa thì nơi đó xem được giống, lần bón phân, phun thuốc và hình ruộng bạn cho xem."],
  ["Đánh giá sau khi mua bán: số sao, điều bạn chọn, câu bạn viết", "Cho người khác biết ai mua bán đàng hoàng.", LOGGED_IN],
  ["Chuyến đi lấy hàng: tên, số điện thoại người chở, ngày lấy, chỗ nhận", "Để chủ ruộng biết ai tới lấy. Người chở nhận tên, số điện thoại, vị trí ruộng của chủ ruộng để tới lấy, không thấy giá mua.", "Nơi mua, chủ ruộng có hàng trong chuyến, người chở. Xong chuyến 7 ngày thì người chở thôi thấy"],
  ["Thông tin máy để gửi thông báo, nhật ký lỗi", "Gửi thông báo khi bạn bật, sửa lỗi app.", "Người vận hành"],
];

// [bên, làm gì, nhận thông tin gì]
const PROCESSORS = [
  ["Supabase", "Lưu dữ liệu, ảnh, đăng nhập. Máy chủ ở Hàn Quốc.", "Toàn bộ thông tin trong app"],
  ["Vercel", "Chạy ứng dụng.", "Thông tin đi qua khi bạn dùng app"],
  ["eSMS (Việt Nam)", "Gửi mã đăng nhập, khi phần gửi tin nhắn được bật.", "Số điện thoại, mã đăng nhập"],
  ["Anthropic", "Trả lời câu hỏi sâu bệnh, khi mục Hỏi AI được bật.", "Câu hỏi, ảnh, tên thửa, loại cây, ngày trồng. Không kèm tên hay số điện thoại. Xì Xào không lưu ảnh này, chỉ lưu câu hỏi và câu trả lời để bạn xem lại"],
  ["Open-Meteo, OpenStreetMap", "Thời tiết, bản đồ.", "Toạ độ gần đúng hoặc vùng bản đồ bạn xem, địa chỉ mạng của máy"],
  ["Dịch vụ thông báo của Google, Apple hoặc trình duyệt", "Chuyển thông báo tới máy.", "Nội dung thông báo"],
];

const DEADLINES = [
  ["Xem hoặc sửa thông tin", "10 ngày"],
  ["Rút lại đồng ý, hạn chế, phản đối", "15 ngày"],
  ["Xoá thông tin", "20 ngày"],
];

export default function PrivacyPage() {
  return (
    <article className="flex flex-col gap-4 pb-8 leading-relaxed">
      <Link href="/" className="back"><Ico e="←" /> Xì Xào</Link>
      <h1 className="text-3xl font-extrabold text-brand">Chính sách quyền riêng tư</h1>
      <p className="text-stone-600">
        Phiên bản {TERMS_VERSION}. Viết dựa theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP.
      </p>
      <p>Trang này nói Xì Xào giữ thông tin gì của bạn, dùng để làm gì, ai xem được, và bạn có quyền gì.</p>

      <LegalSection title="1. Ai giữ thông tin của bạn">
        <p>{OPERATOR_TEXT} {CONTACT_TEXT}</p>
      </LegalSection>

      <LegalSection title="2. Xì Xào giữ thông tin gì, ai xem được">
        <p>“Bà con đã đăng nhập” là mọi người có tài khoản Xì Xào.</p>
        <ul className="flex flex-col gap-2">
          {DATA.map(([what, why, who]) => (
            <li key={what} className="rounded-2xl bg-stone-50 p-3">
              <b className="block">{what}</b>
              {why}
              <span className="mt-1 block text-stone-700"><b>Ai xem được:</b> {who}.</span>
            </li>
          ))}
        </ul>
        <p>
          <b>Ảnh:</b> ảnh bạn đăng lên chợ hoặc bảng tin có đường dẫn riêng. Ai có đường dẫn đó đều mở được, kể cả người không có tài khoản. Đừng đăng ảnh giấy tờ tuỳ thân hay số tài khoản.
        </p>
        <p>
          <b>Người vận hành:</b> quản trị viên chỉ mở thông tin của bạn khi xử lý báo cáo, sửa lỗi hoặc khi pháp luật yêu cầu.
        </p>
      </LegalSection>

      <LegalSection title="3. Vị trí của bạn là thông tin nhạy cảm">
        <p>
          Theo luật, vị trí lấy từ định vị của điện thoại là dữ liệu cá nhân nhạy cảm. Xì Xào chỉ lấy vị trí lúc bạn bấm nút, không theo dõi bạn đi đâu.
        </p>
        <LegalList
          items={[
            "Bạn không đưa vị trí thì vẫn dùng app được, nhưng app không xếp được theo gần xa.",
            "Màn hình app chỉ hiện khoảng cách tới bạn. App còn đang thử, toạ độ trong hồ sơ chưa được khoá riêng với người đã đăng nhập. Nếu ngại, bạn chọn một điểm gần nhà thay vì đúng nhà.",
            "Khi đăng tin mà không chọn chỗ khác, app dùng vị trí trong hồ sơ của bạn. Người xem tin bấm chỉ đường sẽ tới đúng chỗ đó.",
            "Muốn đổi vị trí thì vào Hồ sơ chọn chỗ khác. Muốn bỏ hẳn thì liên hệ theo mục 1.",
          ]}
        />
      </LegalSection>

      <LegalSection title="4. Người nhà, người được đăng giúp, người đặt hàng">
        <p>
          <b>Nhà mình:</b> người bạn mời vào xem được thửa ruộng và chi phí của bạn. Họ chỉ sửa được khi bạn cho phép. Hai bên gỡ nhau ra lúc nào cũng được.
        </p>
        <p>
          <b>Đăng giúp:</b> người đăng phải hỏi ý trước khi ghi tên, số điện thoại của người được giúp. Tên và số đó sẽ hiện trên tin. Người được giúp muốn gỡ thì báo người đăng hoặc liên hệ theo mục 1.
        </p>
        <p>
          <b>Trang đặt hàng:</b> ai có đường dẫn đều xem được, không cần tài khoản. Trang hiện tên người bán, tên nhà vườn, xã, mặt hàng, giá và hành trình của thửa ruộng. Tên và số điện thoại người đặt chỉ chủ trang và nhà vườn thấy, để giao hàng và thu tiền.
        </p>
      </LegalSection>

      <LegalSection title="5. Xì Xào nhờ ai xử lý thông tin">
        <ul className="flex flex-col gap-2">
          {PROCESSORS.map(([who, what, gets]) => (
            <li key={who} className="rounded-2xl bg-stone-50 p-3">
              <b className="block">{who}</b>
              {what}
              <span className="mt-1 block text-stone-700"><b>Nhận:</b> {gets}.</span>
            </li>
          ))}
        </ul>
        <p>
          Một số bên ở ngoài Việt Nam, nên thông tin của bạn được chuyển và lưu ở nước ngoài cho các việc trên. Khi bạn bấm Chỉ đường hoặc Zalo, Google Maps hoặc Zalo xử lý thông tin theo chính sách của họ.
        </p>
        <p>
          Xì Xào không bán thông tin của bạn và không dùng để chạy quảng cáo. Xì Xào chỉ đưa thông tin cho cơ quan nhà nước khi pháp luật yêu cầu.
        </p>
      </LegalSection>

      <LegalSection title="6. Lưu trên máy của bạn">
        <p>
          Xì Xào lưu cookie để giữ đăng nhập và nhớ lời mời vào Nhà mình, và lưu cỡ chữ bạn chọn. Xì Xào không dùng cookie quảng cáo.
        </p>
      </LegalSection>

      <LegalSection title="7. Giữ trong bao lâu">
        <LegalList
          items={[
            "Thông tin được giữ khi bạn còn dùng tài khoản. Nhật ký lỗi tự xoá sau 60 ngày.",
            "Khi bạn xoá tài khoản, hồ sơ, tin đăng, thửa ruộng, thu chi, bình luận và ảnh của bạn bị xoá, không khôi phục được. Đơn mua bán của bạn, kèm số cân và ảnh trả tiền, cũng mất ở phía người kia.",
            "Câu hỏi đã giải quyết trong Sổ tay nhà nông vẫn được giữ, nhưng không còn gắn với tài khoản của bạn. Muốn xoá luôn phần này thì liên hệ theo mục 1.",
            "Tên hoặc số điện thoại của bạn do người khác tự ghi trong sổ của họ có thể vẫn còn. Bạn liên hệ để được giúp gỡ.",
          ]}
        />
      </LegalSection>

      <LegalSection title="8. Quyền của bạn">
        <p>
          Bạn được biết, xem, sửa, xoá thông tin của mình, rút lại sự đồng ý, yêu cầu hạn chế hoặc phản đối việc xử lý, khiếu nại, khởi kiện và đòi bồi thường theo pháp luật.
        </p>
        <p>
          Bạn tự sửa thông tin hoặc xoá tài khoản trong mục <b>Hồ sơ</b>. Việc khác thì liên hệ theo mục 1. Xì Xào trả lời trong 2 ngày làm việc và làm xong trong thời hạn sau:
        </p>
        <ul className="flex flex-col gap-2">
          {DEADLINES.map(([what, days]) => (
            <li key={what} className="flex justify-between gap-3 rounded-2xl bg-stone-50 p-3">
              <span>{what}</span>
              <b className="shrink-0">{days}</b>
            </li>
          ))}
        </ul>
        <p>
          Nếu cần thêm thời gian, Xì Xào sẽ báo bạn lý do. Rút lại đồng ý không làm mất hiệu lực của những việc đã xử lý trước đó.
        </p>
      </LegalSection>

      <LegalSection title="9. Giữ an toàn và khi có sự cố">
        <p>
          Thông tin được mã hoá trên đường truyền. Thửa ruộng, thu chi, đề nghị giá, đơn mua bán và ảnh trả tiền chỉ người ghi ở mục 2 mới xem được. Không hệ thống nào an toàn tuyệt đối. Nếu lộ thông tin vị trí của bạn, Xì Xào báo cho bạn và cơ quan chức năng trong 72 giờ từ lúc phát hiện, kèm cách phòng tránh.
        </p>
      </LegalSection>

      <LegalSection title="10. Trẻ em">
        <p>
          Xì Xào dành cho người từ đủ 18 tuổi. Nếu biết tài khoản là của người chưa đủ tuổi, Xì Xào sẽ khoá và xoá thông tin. Đừng đăng ảnh rõ mặt trẻ em khi chưa có cha mẹ đồng ý.
        </p>
      </LegalSection>

      <LegalSection title="11. Khi chính sách thay đổi">
        <p>
          Có thay đổi quan trọng, Xì Xào đổi số phiên bản ở đầu trang này và hỏi lại bạn ở lần đăng nhập sau.
        </p>
      </LegalSection>

      <p className="text-stone-600">
        Xem thêm <Link href="/dieu-khoan" className="text-brand underline">Điều khoản sử dụng</Link>.
      </p>
    </article>
  );
}
