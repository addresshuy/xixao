import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Ảnh hỏi AI đã thu nhỏ trên điện thoại (~300 KB), chừa dư cho ảnh lớn
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    // Quay lại trang vừa xem trong 30 giây thì hiện ngay, khỏi tải lại.
    // Vì vậy hành động nào ghi dữ liệu cũng phải gọi refresh() để bỏ bản đang giữ.
    staleTimes: { dynamic: 30 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
