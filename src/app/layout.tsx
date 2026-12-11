import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const font = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "Xì Xào: Việc làm mùa vụ gần nhà",
  description: "Kết nối chủ ruộng với người làm và đội máy ở gần nhà.",
  applicationName: "Xì Xào",
  appleWebApp: { capable: true, title: "Xì Xào", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#15803d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${font.variable} h-full antialiased`}>
      <body className="min-h-full bg-stone-50 text-stone-900">
        <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 py-6">
          {children}
        </main>
      </body>
    </html>
  );
}
