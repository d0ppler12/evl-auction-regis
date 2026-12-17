"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navbar() {
  const pathname = usePathname();

  if (pathname === "/auction/display") return null;

  const links = [
    { href: "/", label: "Home" },
    { href: "/teams", label: "Teams" },
    { href: "/players", label: "Pool" },
    { href: "/register", label: "Register" },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 px-4 py-3">
      <div className="max-w-7xl mx-auto bg-white/85 backdrop-blur-md border border-sky-100 rounded-2xl px-8 py-4 flex justify-between items-center shadow-[0_10px_30px_-10px_rgba(2,132,199,0.15)]">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-600 flex items-center justify-center shadow-md shadow-sky-600/25">
            <span className="text-white font-display font-black text-lg italic">V</span>
          </div>
          <span className="font-display font-black text-xl text-slate-900 tracking-wider italic">EVL</span>
        </Link>

        {/* Nav Links */}
        <div className="hidden md:flex items-center gap-1 bg-sky-50/70 rounded-xl p-1 border border-sky-100">
          {links.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  isActive
                    ? "bg-sky-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-sky-700 hover:bg-white/80"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Live Button */}
        <Link href="/auction/display">
          <div className="text-sm font-bold px-5 py-2.5 rounded-xl bg-rose-500 text-white hover:bg-rose-600 transition-all shadow-md shadow-rose-500/25 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
            LIVE
          </div>
        </Link>
      </div>
    </nav>
  );
}
