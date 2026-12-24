import type { Metadata } from "next";
import Link from "next/link";
import { EllipsisVertical, Ellipsis, Share, SquarePlus, ToggleRight } from "lucide-react";
import { Ico } from "@/components/ico";
import { CopyLink } from "./copy-link";

export const metadata: Metadata = { title: "Cài Xì Xào lên điện thoại" };

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white">
        {n}
      </span>
      <div className="flex-1 pt-1 text-lg">{children}</div>
    </li>
  );
}

/** Hình nút giống trên điện thoại, đặt giữa câu. */
function Key({ children }: { children: React.ReactNode }) {
  return <span className="mx-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-300 bg-stone-50 align-middle">{children}</span>;
}

export default function InstallPage() {
  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <h1 className="text-3xl font-extrabold text-brand">Cài Xì Xào lên điện thoại</h1>
        <p className="mt-2 text-lg text-stone-700">Không tốn tiền. Cài xong có hình Xì Xào ngoài màn hình, chạm là mở, nhận được thông báo.</p>
      </div>

      <section className="card" aria-labelledby="iphone">
        <h2 id="iphone" className="text-2xl font-bold">iPhone</h2>
        <ol className="mt-4 flex flex-col gap-5">
          <Step n={1}>
            Mở trang này bằng <b>Safari</b> (hình la bàn xanh).
          </Step>
          <Step n={2}>
            Bấm nút <b>Chia sẻ</b>
            <Key><Share aria-hidden className="h-5 w-5" /></Key>
            ở cuối màn hình. Không thấy thì bấm dấu ba chấm
            <Key><Ellipsis aria-hidden className="h-5 w-5" /></Key>
            trước.
          </Step>
          <Step n={3}>
            Kéo xuống, chọn <b>Thêm vào MH chính</b>
            <Key><SquarePlus aria-hidden className="h-5 w-5" /></Key>
          </Step>
          <Step n={4}>
            Nếu thấy nút gạt có chữ <b>ứng dụng web</b>
            <Key><ToggleRight aria-hidden className="h-6 w-6 text-brand" /></Key>
            thì để bật. Bấm <b>Thêm</b>.
          </Step>
          <Step n={5}>
            Ra màn hình chính, mở <b>Xì Xào</b>. Lần đầu có thể phải đăng nhập lại. Vào mục <b>Tôi</b>, bấm <b>Bật thông báo</b>.
          </Step>
        </ol>
        <div className="mt-5 rounded-2xl bg-amber-50 p-4 text-amber-950">
          <p className="text-lg">
            <b>Đang mở trong Zalo, Facebook?</b> Chép địa chỉ rồi mở bằng Safari mới cài được.
          </p>
          <CopyLink />
        </div>
      </section>

      <section className="card" aria-labelledby="android">
        <h2 id="android" className="text-2xl font-bold">Android (Samsung, Oppo, Xiaomi...)</h2>
        <ol className="mt-4 flex flex-col gap-5">
          <Step n={1}>
            Mở trang này bằng <b>Chrome</b>.
          </Step>
          <Step n={2}>
            Bấm dấu ba chấm
            <Key><EllipsisVertical aria-hidden className="h-5 w-5" /></Key>
            ở góc trên.
          </Step>
          <Step n={3}>
            Chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt ứng dụng</b>, rồi bấm <b>Cài đặt</b>.
          </Step>
        </ol>
      </section>

      <Link href="/trang-chu" className="btn-primary text-center">
        <Ico e="🌾" /> Vào Xì Xào
      </Link>
    </div>
  );
}
