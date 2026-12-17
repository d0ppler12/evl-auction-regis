import type { Metadata } from "next";
import { Rajdhani } from "next/font/google";
import "./globals.css";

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
        className={`${rajdhani.className} ${rajdhani.variable} min-h-screen bg-[#FFFDF9] text-slate-900 antialiased selection:bg-amber-200 selection:text-slate-900`}
      >
        {children}
      </body>
    </html>
  );
}
