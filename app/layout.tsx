import type { ReactNode } from "react";
import { IBM_Plex_Sans, IBM_Plex_Serif, IBM_Plex_Mono, Caveat } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const serif = IBM_Plex_Serif({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-serif" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-mono" });
const hand = Caveat({ subsets: ["latin"], weight: ["500"], variable: "--font-hand" });

export const metadata = { title: "Puffin Board" };
export const viewport = { themeColor: "#ebe6df", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} ${hand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
