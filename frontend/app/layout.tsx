import type { Metadata, Viewport } from "next";
// Golos Text is drawn for Cyrillic, including the Kazakh letters. The package ships
// the font files, so neither the build nor the browser depends on Google Fonts.
import "@fontsource-variable/golos-text";
import "@fontsource-variable/unbounded";
import "./globals.css";

export const metadata: Metadata = {
  title: "TanymTor — Учёт успеваемости",
  description:
    "Система учёта результатов учеников на уроке с анализом динамики",
};

export const viewport: Viewport = {
  themeColor: "#07262f",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body className="font-sans">{children}</body>
    </html>
  );
}
