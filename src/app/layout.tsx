import type { Metadata, Viewport } from "next";
import { Rajdhani } from "next/font/google";
import AppShell from "@/components/app/AppShell";
import "./globals.css";
import LiveBar from "@/components/LiveBar";

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-rajdhani",
});

export const metadata: Metadata = {
  title: "Eternia Volleyball League",
  description: "One of the best leagues in Eternia",
  // iPhones read these instead of the manifest.
  appleWebApp: { capable: true, title: "EVL", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${rajdhani.className} ${rajdhani.variable} min-h-screen bg-[#FFFBF5] text-slate-900 antialiased selection:bg-amber-300 selection:text-slate-950`}
      >
        <AppShell />
        {children}
        <LiveBar />
      </body>
    </html>
  );
}
