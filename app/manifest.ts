import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Puffin Board",
    short_name: "Puffin",
    description: "Boards for collecting links, pictures, videos, notes and drawings in one place.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f2ed",
    theme_color: "#ebe6df",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
