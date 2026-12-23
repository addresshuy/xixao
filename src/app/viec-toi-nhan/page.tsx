import { redirect } from "next/navigation";

/** Trang cũ "Việc tôi nhận": nay là Lịch làm. Giữ đường dẫn cho thông báo đã gửi trước đây. */
export default function OldMyJobsPage() {
  redirect("/lich-lam");
}
