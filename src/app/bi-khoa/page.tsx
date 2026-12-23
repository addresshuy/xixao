import { Ico } from "@/components/ico";
import { signOut } from "../trang-chu/actions";

export default function BannedPage() {
  return (
    <div className="flex flex-1 flex-col justify-center gap-4 pt-10 text-center">
      <p className="text-6xl" aria-hidden><Ico e="🔒" /></p>
      <h1 className="text-3xl font-bold">Tài khoản đang bị khoá</h1>
      <p className="text-lg text-stone-700">
        Tài khoản của bạn bị khoá vì có báo cáo vi phạm. Nếu bạn nghĩ có nhầm lẫn, nhờ người quen trong xã liên hệ ban quản trị Xì Xào để được xem lại.
      </p>
      <form action={signOut}>
        <button className="w-full py-3 text-stone-600 underline">Đăng xuất</button>
      </form>
    </div>
  );
}
