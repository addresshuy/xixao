import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Xì Xào: Việc làm mùa vụ gần nhà",
    short_name: "Xì Xào",
    description: "Kết nối chủ ruộng với người làm và đội máy ở gần nhà.",
    start_url: "/trang-chu",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#15803d",
    lang: "vi",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
