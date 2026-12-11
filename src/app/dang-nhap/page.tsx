"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { normalizeVnPhone } from "@/lib/constants";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function sendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
    const { error } = await createClient().auth.verifyOtp({
      phone,
      token: otp.trim(),
      type: "sms",
    });
    setLoading(false);
    if (error) {
      setError("Mã chưa đúng hoặc đã hết hạn.");
      return;
    }
    // Trang chủ sẽ tự chuyển tới bước tiếp theo (chọn vai trò / hồ sơ).
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-6 pt-8">
      <h1 className="text-3xl font-bold text-green-800">Đăng nhập</h1>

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
            className="py-2 text-green-800 underline"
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
