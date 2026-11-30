import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: {
    default: "Financial Comeback",
    template: "%s · Financial Comeback",
  },
  description:
    "A simpler monthly budget for people getting out of debt. Cover the bills, build a cushion, and crush small balances first, then the highest interest rate.",
  applicationName: "Financial Comeback",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Comeback",
    statusBarStyle: "default",
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#1f4d3a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full`}>
      <body className="min-h-full font-sans text-base">{children}</body>
    </html>
  );
}
