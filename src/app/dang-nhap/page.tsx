"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { normalizeVnPhone } from "@/lib/constants";
import Link from "next/link";
import { TERMS_VERSION } from "@/lib/legal";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);

  async function sendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!agreed) {
      setError("Bạn đánh dấu đồng ý điều khoản giúp mình nhé.");
      return;
    }
    const normalized = normalizeVnPhone(phoneInput);
    if (!normalized) {
      setError("Số điện thoại chưa đúng. Ví dụ: 0912 345 678");
      return;
    }
    setLoading(true);
    const { error } = await createClient().auth.signInWithOtp({ phone: normalized });
    setLoading(false);
    if (error) {
      setError("Không gửi được mã. Bạn thử lại sau ít phút nhé.");
      return;
    }
    setPhone(normalized);
    setStep("otp");
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      phone,
      token: otp.trim(),
      type: "sms",
    });
    if (error) {
      setLoading(false);
      setError("Mã chưa đúng hoặc đã hết hạn.");
      return;
    }
    // Lưu lại thời điểm đồng ý điều khoản (Luật 91/2025/QH15)
    await supabase.rpc("accept_terms", { p_version: TERMS_VERSION });
    setLoading(false);
    // Trang chủ sẽ tự chuyển tới bước tiếp theo (chọn vai trò / hồ sơ).
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-6 pt-8">
      <h1 className="text-3xl font-extrabold text-brand">Đăng nhập</h1>

      {step === "phone" ? (
        <form onSubmit={sendOtp} className="flex flex-col gap-4">
          <label className="label" htmlFor="phone">
            Số điện thoại của bạn
          </label>
          <input
            id="phone"
            className="input text-2xl tracking-wide"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0912 345 678"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            required
          />
          <p className="text-stone-600">Chúng tôi sẽ gửi mã 6 số qua tin nhắn.</p>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-stone-50 p-3">
            <input type="checkbox" name="agree" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-7 w-7 shrink-0 accent-brand" />
            <span>
              Tôi đồng ý với{" "}
              <Link href="/dieu-khoan" target="_blank" className="font-semibold text-brand underline">
                Điều khoản sử dụng
              </Link>{" "}
              và{" "}
              <Link href="/chinh-sach" target="_blank" className="font-semibold text-brand underline">
                Chính sách quyền riêng tư
              </Link>
              , cho phép Xì Xào dùng số điện thoại và vị trí như trong chính sách.
            </span>
          </label>
          {error && <p className="font-semibold text-red-700">{error}</p>}
          <button className="btn-primary" disabled={loading}>
            {loading ? "Đang gửi..." : "Gửi mã"}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyOtp} className="flex flex-col gap-4">
          <label className="label" htmlFor="otp">
            Nhập mã đã gửi tới {phone.replace("+84", "0")}
          </label>
          <input
            id="otp"
            className="input text-center text-3xl tracking-[0.5em]"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            required
          />
          {error && <p className="font-semibold text-red-700">{error}</p>}
          <button className="btn-primary" disabled={loading || otp.length < 6}>
            {loading ? "Đang kiểm tra..." : "Xác nhận"}
          </button>
          <button
            type="button"
            className="py-2 text-brand underline"
            onClick={() => {
              setStep("phone");
              setOtp("");
              setError(null);
            }}
          >
            Đổi số điện thoại
          </button>
        </form>
      )}
    </div>
  );
}
