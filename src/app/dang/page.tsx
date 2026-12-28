import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";

type Choice = { href: string; icon: string; title: string; sub: string };

const HELP: Choice = { href: "/dang-giup", icon: "🤝", title: "Đăng giúp bà con", sub: "Đăng giùm cô chú không rành điện thoại, hoặc nhờ người đăng giùm" };
const ALERT: Choice = { href: "/bao-nhanh/moi", icon: "🚨", title: "Báo nhanh cho bà con", sub: "Nước mặn, nước lên xuống, sâu rầy, trộm" };

const TRUCK: Choice = { href: "/xe-cho/dang", icon: "🚚", title: "Tìm xe chở hàng", sub: "Bán xong cần chở hàng tới chợ, siêu thị, bách hoá" };
const HAUL: Choice = { href: "/xe-cho", icon: "🚚", title: "Chuyến hàng cần xe", sub: "Có xe? Nhận chở hàng thuê quanh đây" };

const COMMON: Choice = { href: "/viec-chung/moi", icon: "🤝", title: "Việc chung của xóm", sub: "Nạo vét kênh, đắp bờ, bơm nước, đám tiệc, đám tang cần phụ" };

const BY_ROLE: Record<string, Choice[]> = {
  farmer: [
    { href: "/dang-viec", icon: "👷", title: "Tìm người làm", sub: "Cấy, gặt, phun thuốc, hái trái..." },
    { href: "/cho/thu-mua", icon: "🏪", title: "Chào hàng cho nơi thu mua", sub: "Chọn chợ, siêu thị, bách hoá đang mua rồi gửi hàng" },
    { href: "/cho/ban", icon: "🧺", title: "Bán nông sản", sub: "Đăng hàng để chợ, bách hoá hỏi mua" },
    { href: "/bang-tin/dang?loai=hoi", icon: "🙋", title: "Hỏi bà con", sub: "Cây bị bệnh, hỏi cách làm" },
    { href: "/bang-tin/dang", icon: "✏️", title: "Viết bài", sub: "Kinh nghiệm, khoe mùa, rao vặt" },
    { href: "/gia/bao", icon: "📣", title: "Báo giá hôm nay", sub: "Người ta mua ở chỗ bạn giá bao nhiêu" },
  ],
  worker: [
    { href: "/bang-tin/dang?loai=hoi", icon: "🙋", title: "Hỏi bà con", sub: "Hỏi việc, hỏi cách làm" },
    { href: "/bang-tin/dang", icon: "✏️", title: "Viết bài", sub: "Kinh nghiệm, rao vặt, cho thuê máy" },
  ],
  dealer: [
    { href: "/cua-hang/them", icon: "🏪", title: "Thêm món hàng", sub: "Hình, giá, công dụng, dùng cho cây nào" },
    { href: "/cua-hang/bang-hang", icon: "📋", title: "Cập nhật bằng bảng tính", sub: "Gửi file Excel hoặc link Google Sheet, nhiều món một lần" },
    { href: "/cua-hang/thu-chi", icon: "💰", title: "Ghi bán hàng, thu chi", sub: "Bán món nào, nhập hàng bao nhiêu tiền" },
    { href: "/bang-tin/dang", icon: "✏️", title: "Viết bài", sub: "Chia sẻ cách dùng phân, thuốc cho đúng" },
  ],
  hauler: [
    { href: "/lich-cho/ghi", icon: "🚚", title: "Ghi chuyến nhận ngoài app", sub: "Người quen gọi chở, ghi vô lịch cho khỏi quên" },
    { href: "/bang-tin/dang", icon: "✏️", title: "Viết bài", sub: "Rao có xe, chia sẻ" },
    { href: "/bang-tin/dang?loai=hoi", icon: "🙋", title: "Hỏi bà con", sub: "Hỏi đường, hỏi vùng nào có hàng" },
  ],
  buyer: [
    { href: "/cho/can-mua/moi", icon: "🛻", title: "Thêm loại cần mua", sub: "Lên bảng giá thu mua: giá, số lượng, yêu cầu" },
    { href: "/gia/bao", icon: "📣", title: "Báo giá hôm nay", sub: "Giá bạn đang mua tại ruộng" },
    { href: "/bang-tin/dang?loai=hoi", icon: "🙋", title: "Hỏi bà con", sub: "Hỏi vùng nào có hàng" },
    { href: "/bang-tin/dang", icon: "✏️", title: "Viết bài", sub: "Rao vặt, chia sẻ" },
  ],
};

/** Nút ＋ ở giữa menu: chọn muốn đăng gì, tuỳ vai trò. */
async function PostChooser() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const own = BY_ROLE[profile!.role ?? ""] ?? BY_ROLE.worker;
  const truck = profile!.role === "farmer" || profile!.role === "buyer" ? TRUCK : HAUL;
  const list = [own[0], ALERT, ...own.slice(1), truck, COMMON, HELP];
  return (
    <ul className="flex flex-col gap-3" data-testid="post-choices">
      {list.map((c) => (
        <li key={c.href}>
          <Link href={c.href} className="flex min-h-20 items-center gap-4 rounded-3xl border border-stone-200 bg-white p-4">
            <span className="text-3xl text-brand" aria-hidden><Ico e={c.icon} /></span>
            <span className="min-w-0">
              <span className="block text-xl font-bold">{c.title}</span>
              <span className="block text-stone-600">{c.sub}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function PostPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <h1 className="text-3xl font-bold text-brand">Bạn muốn đăng gì?</h1>
      <Suspense fallback={<Loading />}>
        <PostChooser />
      </Suspense>
      <AppNav />
    </div>
  );
}
