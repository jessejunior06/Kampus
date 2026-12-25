import type { Metadata } from "next";
import { Bricolage_Grotesque, Gabarito, Space_Mono } from "next/font/google";
import "./globals.css";

// Spec §8: the only three fonts SlydThru uses.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const gabarito = Gabarito({ subsets: ["latin"], variable: "--font-gabarito", display: "swap" });
const spaceMono = Space_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-space-mono", display: "swap" });

export const metadata: Metadata = {
  title: "SlydThru",
  description: "Slide thru campus. Buy, sell and link up with verified students on your campus.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${gabarito.variable} ${spaceMono.variable}`}>
      <body className="min-h-dvh bg-paper text-ink font-sans antialiased">{children}</body>
    </html>
  );
}
