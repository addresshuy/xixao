import { Ico } from "@/components/ico";
import { aiEnabled } from "@/lib/ai";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import Link from "next/link";
import { ExpertBadge } from "@/components/expert-badge";
import { ChevronRight } from "lucide-react";
import { redirect } from "next/navigation";
import { countUnread, getCurrentProfile } from "@/lib/supabase/server";
import { buyerHasTruck } from "@/lib/deal";
import { buyKind } from "@/lib/retail";
import { ROLES } from "@/lib/constants";
import { ProfileForm } from "./profile-form";
import { FontSizePicker } from "@/components/font-size-picker";
import { PushToggle } from "@/components/push-toggle";
import { signOut } from "../trang-chu/actions";
import { DeleteAccount } from "./delete-account";

type LinkItem = { href: string; icon: string; label: string; sub?: string; hot?: boolean };

async function ProfilePageContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (!profile?.role) redirect("/chon-vai-tro");

  const role = ROLES.find((r) => r.value === profile.role)!;
  // Mục chưa có trên menu dưới cùng thì để ở đây, chia nhóm: của mình, trong xóm, học hỏi và sửa hồ sơ
  const farmer = profile.role === "farmer";
  const buyer = profile.role === "buyer";
  const hauler = profile.role === "hauler";
  const dealer = profile.role === "dealer";
  const working = profile.role === "worker" || profile.role === "service";
  const unread = await countUnread();
  const has = (on: boolean, l: LinkItem) => (on ? [l] : []);
  const groups: LinkItem[][] = [
    [
      { href: "/thong-bao", icon: "🔔", label: "Thông báo", sub: unread ? `${unread} tin chưa đọc` : undefined, hot: true },
      ...has(dealer, { href: "/cua-hang", icon: "🏪", label: "Cửa hàng của tôi", sub: "Món đang bán, giá, còn hay hết" }),
      ...has(dealer, { href: "/cua-hang/thong-tin", icon: "🛡", label: "Giờ mở cửa, giấy bán thuốc" }),
      ...has(dealer, { href: "/cua-hang/thu-chi", icon: "💰", label: "Sổ thu chi", sub: "Bán được bao nhiêu, nhập hàng bao nhiêu" }),
      ...has(buyer, { href: "/thu-mua", icon: "🏪", label: "Quầy thu mua của tôi", sub: "Bảng giá, hàng được chào" }),
      ...has(farmer, { href: "/viec-cua-toi", icon: "📋", label: "Việc tôi đã đăng", sub: "Ai đã gọi, đã hẹn ai" }),
      ...has(working, { href: "/lich-lam", icon: "📅", label: "Lịch làm của tôi" }),
      ...has(farmer || buyer, { href: "/cho/cua-toi", icon: "🧺", label: buyer ? "Đơn mua của tôi" : "Đơn bán của tôi", sub: "Còn thiếu tiền, đang làm, đã đủ" }),
      ...has(hauler || !!profile.haul_on, { href: "/lich-cho", icon: "🚚", label: "Lịch chở của tôi" }),
      ...has(buyer, { href: "/giao-hang", icon: "📦", label: "Hàng về", sub: "Ai đi lấy, hàng nào sắp tới" }),
      { href: "/cuoc-goi", icon: "📞", label: "Đã gọi, đã nhắn", sub: "Gọi ai, ai gọi mình" },
      ...has(!hauler && !dealer, { href: "/thu-chi", icon: "💰", label: "Sổ thu chi" }),
      ...has(hauler || !!profile.haul_on, { href: "/lich-cho/thu-chi", icon: "💰", label: "Thu chi chở hàng" }),
      ...has(buyer, { href: "/ho-so/noi-nhan", icon: "🏪", label: "Nơi nhận hàng", sub: [buyKind(profile.buy_kind)?.label, profile.receive_place].filter(Boolean).join(", ") || "Chưa ghi" }),
      ...has(buyer, { href: "/ho-so/xe-thu-mua", icon: "🚚", label: "Xe tới lấy hàng", sub: buyerHasTruck(profile) ? "Có xe, tới ruộng lấy" : profile.buy_truck === false ? "Chưa có xe" : "Chưa ghi" }),
      ...has(hauler, { href: "/xe-cho/xe-cua-toi", icon: "🔧", label: "Xe của tôi", sub: "Loại xe, chở bao nhiêu, chạy bao xa" }),
    ],
    [
      { href: "/ap", icon: "🏡", label: "Ấp của tôi" },
      ...has(!buyer && !hauler && !dealer, { href: "/van-cong", icon: "🤝", label: "Sổ đổi công", sub: "Ai nợ công ai" }),
      ...has(!buyer && !dealer, { href: "/nha-minh", icon: "👥", label: "Con cháu ở xa", sub: farmer ? "Cho xem ruộng, góp tiền" : "Xem ruộng ba mẹ ở quê" }),
      ...has(farmer, { href: "/doi-dich-vu", icon: "🚜", label: "Tìm máy cày, máy gặt" }),
      { href: "/xe-cho", icon: "🚚", label: farmer || buyer ? "Xe chở hàng" : profile.haul_on ? "Chuyến hàng cần xe" : "Có xe? Nhận chở hàng thuê" },
      ...has(working || hauler || dealer, { href: "/cho", icon: "🧺", label: "Chợ nông sản, vật tư" }),
    ],
    [
      { href: "/so-tay", icon: "📖", label: aiEnabled() ? "Sổ tay nhà nông, hỏi máy" : "Sổ tay nhà nông", sub: "Cách trồng, sâu bệnh, thuốc" },
      { href: "/bang-tin", icon: "📰", label: "Bà con hỏi đáp" },
      // Huy hiệu dành cho người làm ruộng giỏi: đội máy, thương lái không cần thấy
      ...has(farmer || profile.role === "worker" || !!profile.expert, { href: "/ho-so/huy-hieu", icon: "🌟", label: "Huy hiệu Nông dân giỏi" }),
      { href: "/cai-app", icon: "📲", label: "Cài app lên điện thoại", sub: "iPhone, Android" },
      { href: "#sua", icon: "👤", label: "Sửa tên, chỗ ở" },
      ...has(!!profile.is_admin, { href: "/quan-tri", icon: "🛡", label: "Trang quản trị" }),
    ],
  ];
  const done = !!profile.full_name;

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <h1 className="text-3xl font-extrabold text-brand">{profile.full_name || "Hồ sơ của bạn"}</h1>
        <p className="mt-1 text-stone-600">
          {profile.expert && (
            <Link href="/ho-so/huy-hieu" className="mr-2 inline-block align-middle">
              <ExpertBadge />
            </Link>
          )}
          <Ico e={role.icon} /> {role.title}.{" "}
          <Link href="/chon-vai-tro" className="text-brand underline">
            Đổi
          </Link>
        </p>
      </div>
      <FontSizePicker />
      {done && (
        <nav aria-label="Lối tắt" className="flex flex-col gap-4">
          {groups.map((g) => (
            <ul key={g[0].href} className="card py-1!">
              {g.map((l) => (
                <li key={l.href} className="border-b border-stone-200 last:border-0">
                  <Link href={l.href} className="flex min-h-16 items-center gap-3 py-2">
                    <span className="text-2xl text-brand" aria-hidden><Ico e={l.icon} /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-lg leading-tight">{l.label}</b>
                      {l.sub && <span className={l.hot ? "text-red-700" : "text-stone-600"}>{l.sub}</span>}
                    </span>
                    <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </nav>
      )}
      {done && <PushToggle />}
      <h2 id="sua" className="scroll-mt-4 text-xl font-bold">Sửa tên, chỗ ở</h2>
      <ProfileForm profile={profile} />
      {done && (
        <form action={signOut}>
          <button className="w-full py-3 text-stone-600 underline">Đăng xuất</button>
        </form>
      )}
      <DeleteAccount />
      <p className="text-center text-sm text-stone-600">
        <Link href="/dieu-khoan" className="underline">Điều khoản</Link>, <Link href="/chinh-sach" className="underline">Quyền riêng tư</Link>
      </p>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <ProfilePageContent />
      </Suspense>
      <AppNav />
    </>
  );
}
