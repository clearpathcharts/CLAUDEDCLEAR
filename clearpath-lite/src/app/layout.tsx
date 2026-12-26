import type { Metadata, Viewport } from "next";
import en from "@/locales/en.json";
import "./globals.css";

export const metadata: Metadata = {
  title: en.appName,
  description: en.languageIntro,
  icons: { icon: "/patterns/clearpath-flame.png", apple: "/patterns/clearpath-flame.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#030307",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
