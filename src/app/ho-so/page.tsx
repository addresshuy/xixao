import { aiEnabled } from "@/lib/ai";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import Link from "next/link";
import { ExpertBadge } from "@/components/expert-badge";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ROLES } from "@/lib/constants";
import { ProfileForm } from "./profile-form";
import { FontSizePicker } from "@/components/font-size-picker";
import { PushToggle } from "@/components/push-toggle";
import { signOut } from "../trang-chu/actions";
import { DeleteAccount } from "./delete-account";

async function ProfilePageContent() {
  const { userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (!profile?.role) redirect("/chon-vai-tro");

  const role = ROLES.find((r) => r.value === profile.role)!;
  // Mục chưa có trên menu dưới cùng thì để ở đây
  const links =
    profile.role === "farmer"
      ? [
          { href: "/thong-bao", label: "🔔 Thông báo" },
          { href: "/ap", label: "🏡 Ấp của tôi" },
          { href: "/van-cong", label: "🤝 Sổ vần công" },
          { href: "/bang-tin", label: "📰 Bảng tin xóm" },
          { href: "/ho-so/huy-hieu", label: "🌟 Huy hiệu Nông dân giỏi" },
          { href: "/viec-cua-toi", label: "📋 Việc tôi đã đăng" },
          { href: "/so-tay", label: aiEnabled() ? "📖 Sổ tay nhà nông, hỏi AI" : "📖 Sổ tay nhà nông" },
          { href: "/doi-dich-vu", label: "🚜 Tìm đội máy gần tôi" },
          { href: "/cho/can-mua", label: "🧺 Chợ nông sản" },
          { href: "/cho/cua-toi", label: "📦 Đơn mua bán của tôi" },
          { href: "/xe-cho", label: "🚚 Xe chở hàng" },
        ]
      : profile.role === "buyer"
        ? [
            { href: "/cho/cua-toi", label: "📦 Đơn mua bán của tôi" },
            { href: "/thu-chi", label: "💰 Sổ thu chi" },
            { href: "/ap", label: "🏡 Ấp của tôi" },
            { href: "/bang-tin", label: "📰 Bảng tin xóm" },
            { href: "/xe-cho", label: "🚚 Xe chở hàng" },
          ]
        : [
            { href: "/thu-chi", label: "💰 Sổ thu chi" },
            { href: "/ap", label: "🏡 Ấp của tôi" },
            { href: "/van-cong", label: "🤝 Sổ vần công" },
            // Huy hiệu dành cho người làm ruộng giỏi: đội máy không cần thấy
            ...(profile.role === "worker" || profile.expert ? [{ href: "/ho-so/huy-hieu", label: "🌟 Huy hiệu Nông dân giỏi" }] : []),
            { href: "/so-tay", label: aiEnabled() ? "📖 Sổ tay nhà nông, hỏi AI" : "📖 Sổ tay nhà nông" },
            { href: "/cho", label: "🧺 Chợ nông sản" },
            { href: "/xe-cho", label: profile.haul_on ? "🚚 Chuyến hàng cần xe" : "🚚 Có xe? Nhận chở hàng thuê" },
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
          {role.icon} {role.title} ·{" "}
          <Link href="/chon-vai-tro" className="text-brand underline">
            đổi
          </Link>
        </p>
      </div>
      {done && (
        <nav aria-label="Lối tắt" className="flex flex-col gap-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="flex min-h-13 items-center justify-between rounded-2xl bg-mint px-5 text-lg font-semibold text-brand-dark">
              {l.label} <span aria-hidden>›</span>
            </Link>
          ))}
          {profile.is_admin && (
            <Link href="/quan-tri" className="flex min-h-13 items-center justify-between rounded-2xl bg-stone-100 px-5 text-lg font-semibold">
              🛡️ Trang quản trị <span aria-hidden>›</span>
            </Link>
          )}
        </nav>
      )}
      <FontSizePicker />
      {done && <PushToggle />}
      <h2 className="text-xl font-bold">Thông tin của bạn</h2>
      <ProfileForm profile={profile} />
      {done && (
        <form action={signOut}>
          <button className="w-full py-3 text-stone-600 underline">Đăng xuất</button>
        </form>
      )}
      <DeleteAccount />
      <p className="text-center text-sm text-stone-600">
        <Link href="/dieu-khoan" className="underline">Điều khoản</Link> · <Link href="/chinh-sach" className="underline">Quyền riêng tư</Link>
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
