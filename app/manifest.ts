import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Condor Canvas",
    short_name: "Condor",
    description: "Boards for collecting links, pictures, videos, notes and drawings in one place.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f2ed",
    theme_color: "#ebe6df",
    // Condor Canvas shows up in Android's Share menu: links, text and pictures go to the inbox.
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: { title: "title", text: "text", url: "url", files: [{ name: "files", accept: ["image/*"] }] },
    },
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
