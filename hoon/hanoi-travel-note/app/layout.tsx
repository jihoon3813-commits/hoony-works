import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "하노이 · 하롱베이 | 여행 노트",
  description:
    "날짜별 여행 일정과 숙소, 준비물, 사진과 메모를 한곳에서 관리하세요.",
  icons: { icon: "/favicon.svg", apple: "/favicon.svg" },
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "여행 노트" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
