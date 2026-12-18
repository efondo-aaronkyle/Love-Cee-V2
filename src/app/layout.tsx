import "@fontsource-variable/inter";
import "@fontsource-variable/sora";
import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import { AppProviders } from "@/components/providers";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Love Cee POS & Inventory",
    template: "%s | Love Cee",
  },
  description:
    "Cookie shop Point-of-Sale and Inventory Management System for Love Cee.",
  icons: {
    icon: [{ url: "/images/lovecee-logo.png", type: "image/png" }],
    shortcut: "/images/lovecee-logo.png",
    apple: "/images/lovecee-logo.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
