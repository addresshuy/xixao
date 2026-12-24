import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Ico } from "@/components/ico";

const box = "flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4";

export default function SuspectPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/thuoc/kiem-tra" className="back"><Ico e="←" /> Kiểm tra trước khi mua</Link>
        <h1 className="mt-1 text-3xl font-bold text-brand">Nghi mua nhầm hàng giả</h1>
      </div>
      <section className={box}>
        <h2 className="text-xl font-bold">Làm ngay</h2>
        <ol className="flex list-decimal flex-col gap-1 pl-6 text-lg">
          <li>Ngưng dùng gói, bao đó.</li>
          <li>Giữ vỏ, phần còn lại và hóa đơn.</li>
          <li>Chụp hình nhãn, số lô và chỗ ruộng bị ảnh hưởng.</li>
          <li>Ghi lại đã dùng bao nhiêu, ngày nào, thửa nào.</li>
        </ol>
      </section>
      <section className={box}>
        <h2 className="text-xl font-bold">Báo cho ai</h2>
        <p>Quản lý thị trường nhận tin báo hàng giả qua đường dây nóng.</p>
        <a href="tel:1900888655" className="btn-primary"><Ico e="📞" /> Gọi 1900 888 655</a>
        <p>Hoặc mang vỏ và phần còn lại lên xã, gặp cán bộ nông nghiệp để được chỉ chỗ kiểm nghiệm.</p>
      </section>
      <section className={box}>
        <h2 className="text-xl font-bold">Phun không ăn chưa chắc là thuốc giả</h2>
        <ul className="flex list-disc flex-col gap-1 pl-6">
          <li>Phun xong có gặp mưa không?</li>
          <li>Pha đúng liều, đủ nước chưa?</li>
          <li>Sâu có lờn thuốc vì dùng hoài một loại không?</li>
        </ul>
      </section>
      <p className="rounded-2xl bg-stone-100 p-4 text-stone-800">
        <b>Đừng vội đăng tên nơi bán lên bảng tin.</b> Chỉ cơ quan kiểm nghiệm mới nói chắc được là hàng giả.
      </p>
      <AppNav />
    </div>
  );
}
