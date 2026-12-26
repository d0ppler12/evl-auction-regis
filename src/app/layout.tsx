import type { Metadata } from "next";
import { Rajdhani } from "next/font/google";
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
        {children}
        <LiveBar />
      </body>
    </html>
  );
}
