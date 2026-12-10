import type { MetadataRoute } from "next";

/** PWA manifest. iPhones only deliver web push to apps added to the Home Screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kampus",
    short_name: "Kampus",
    description: "Buy and sell with verified students on campus.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F6F1E7",
    theme_color: "#F6F1E7",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
