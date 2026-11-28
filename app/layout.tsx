import type { ReactNode } from "react";
import { IBM_Plex_Sans, IBM_Plex_Serif, IBM_Plex_Mono, Caveat, Nunito, Roboto_Slab, Cormorant_Garamond, Patrick_Hand, Special_Elite } from "next/font/google";
import "./globals.css";
import "./panels.css";
import { RegisterSW } from "@/ui/RegisterSW";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const serif = IBM_Plex_Serif({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-serif" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-mono" });
const rounded = Nunito({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-rounded" });
const slab = Roboto_Slab({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-slab" });
const elegant = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-elegant" });
const print = Patrick_Hand({ subsets: ["latin"], weight: ["400"], variable: "--font-print" });
const typewriter = Special_Elite({ subsets: ["latin"], weight: ["400"], variable: "--font-typewriter" });
const hand = Caveat({ subsets: ["latin"], weight: ["500"], variable: "--font-hand" });

const CONDOR_TITLE = "Condor Canvas";
const CONDOR_DESC = "Boards for links, pictures, videos, notes and drawings.";

export const metadata = {
  metadataBase: new URL("https://condor.lastivka.dev"),
  title: CONDOR_TITLE,
  description: CONDOR_DESC,
  openGraph: {
    type: "website",
    siteName: CONDOR_TITLE,
    title: CONDOR_TITLE,
    description: CONDOR_DESC,
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Condor Canvas studio board preview" }],
  },
  twitter: {
    card: "summary_large_image",
    title: CONDOR_TITLE,
    description: CONDOR_DESC,
    images: ["/opengraph-image.png"],
  },
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Condor Canvas" },
};
export const viewport = { themeColor: "#ebe6df", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} ${hand.variable} ${rounded.variable} ${slab.variable} ${elegant.variable} ${print.variable} ${typewriter.variable}`}>
      <body>{children}<RegisterSW /></body>
    </html>
  );
}
