import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "电子明信片｜把想念认真寄出",
  description: "选一张照片，写几句真心话，制作一张有温度的电子明信片。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
