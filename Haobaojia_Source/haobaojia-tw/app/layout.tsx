import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "好報價｜台灣雲端報價單",
  description: "把每一份專業，變成一份好報價。支援台灣營業稅計算、雲端儲存、跨裝置編輯與 A4 列印。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <body className="antialiased">{children}</body>
    </html>
  );
}
