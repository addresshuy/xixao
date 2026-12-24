import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { StaleNotice } from "@/components/stale-notice";
import { SwRegister } from "@/components/sw-register";

const font = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Xì Xào: Việc làm mùa vụ gần nhà",
  description: "Kết nối chủ ruộng với người làm và đội máy ở gần nhà.",
  applicationName: "Xì Xào",
  appleWebApp: { capable: true, title: "Xì Xào", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#007e2f",
  width: "device-width",
  initialScale: 1,
  // iPhone: cho env(safe-area-inset-bottom) có số thật, menu dưới không bị thanh vuốt đè
  viewportFit: "cover",
};

/** Đọc cỡ chữ đã chọn (Hồ sơ → Cỡ chữ) trước khi vẽ trang, để chữ không bị nhảy. */
const FONT_SIZE_SCRIPT = `try{var f=localStorage.getItem("xx-fs");if(f==="to"||f==="rat_to")document.documentElement.dataset.fs=f}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: script dưới đây gắn data-fs (cỡ chữ) trước khi React chạy
    <html lang="vi" className={`${font.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: FONT_SIZE_SCRIPT }} />
      </head>
      <body className="min-h-full bg-white text-stone-900">
        <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pt-4 pb-32">
          {children}
        </main>
        <StaleNotice />
        <SwRegister />
      </body>
    </html>
  );
}
