import "server-only";
import { after } from "next/server";
import { deliverPush } from "./push";

/** Gửi thông báo đẩy sau khi trả kết quả cho người dùng (không làm chậm thao tác). */
export function pushAfter() {
  after(async () => {
    try {
      await deliverPush();
    } catch (e) {
      console.error("push failed", e);
    }
  });
}
