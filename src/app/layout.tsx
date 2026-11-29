import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OrderBlock — Live Order Blocks & Liquidity for F&O Stocks",
  description:
    "See live order blocks, fair value gaps and liquidity zones on 200+ Indian F&O stocks. Bullish and bearish setups ranked every minute. An independent open-source replica built for education.",
  keywords: ["order blocks", "liquidity", "SMC", "F&O", "NSE", "trading", "smart money concepts"],
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%230a0e14'/%3E%3Crect x='6' y='14' width='20' height='12' rx='2' fill='%2322e584'/%3E%3Crect x='9' y='6' width='14' height='6' rx='2' fill='%23ff4d5e'/%3E%3C/svg%3E",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
