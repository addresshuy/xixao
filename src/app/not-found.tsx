import { Ico } from "@/components/ico";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <span className="text-6xl" aria-hidden>
        <Ico e="🌾" />
      </span>
      <h1 className="text-2xl font-extrabold text-brand">Không tìm thấy trang này</h1>
      <p className="text-lg text-stone-700">Tin có thể đã bị xoá hoặc đường dẫn chưa đúng.</p>
      <Link href="/trang-chu" className="btn-primary">
        Về trang chủ
      </Link>
    </div>
  );
}
