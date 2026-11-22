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

export const metadata = { title: "Condor Canvas", icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" }, appleWebApp: { capable: true, title: "Condor Canvas" } };
export const viewport = { themeColor: "#ebe6df", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} ${hand.variable} ${rounded.variable} ${slab.variable} ${elegant.variable} ${print.variable} ${typewriter.variable}`}>
      <body>{children}<RegisterSW /></body>
    </html>
  );
}
