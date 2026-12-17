"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Navbar() {
  const pathname = usePathname();
  const [playerSession, setPlayerSession] = useState<any>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch("/api/players/me");
        if (res.ok) {
          const data = await res.json();
          setPlayerSession(data.player);
        }
      } catch (e) {
        // ignore
      }
    };
    checkSession();
  }, []);

  const getLinkClass = (path: string) => {
    const isActive = pathname === path;
    if (isActive) {
      return "text-sky-600 font-extrabold transition-colors relative py-1";
    }
    return "text-slate-600 hover:text-sky-600 transition-colors py-1";
  };

  const navLinks = [
    { href: "/", label: "HOME" },
    { href: "/teams", label: "TEAMS" },
    { href: "/players", label: "PLAYERS" },
    { href: "/points-table", label: "POINTS TABLE" },
    { href: "/fixtures", label: "FIXTURES" },
  ];

  return (
    <nav className="sticky top-0 z-50 transition-all duration-300 border-b border-sky-100 bg-white/85 backdrop-blur-md shadow-[0_4px_24px_-8px_rgba(2,132,199,0.1)]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 flex items-center justify-center relative">
            <Image
              src="/evl-hero.png"
              alt="EVL Logo"
              fill
              className="object-contain filter drop-shadow-[0_4px_10px_rgba(2,132,199,0.22)] group-hover:scale-105 transition-transform"
              sizes="40px"
              priority
            />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900 hidden sm:block">
            ETERNIA{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-cyan-500 font-extrabold">
              VOLLEYBALL
            </span>
          </span>
        </Link>

        {/* Desktop Links */}
        <div className="hidden md:flex items-center gap-8 text-sm font-bold tracking-wide">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link key={link.href} href={link.href} className={getLinkClass(link.href)}>
                {link.label}
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    className="absolute bottom-[-22px] left-0 right-0 h-[3px] rounded-full bg-gradient-to-r from-sky-500 to-amber-400"
                  />
                )}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/fixtures"
            className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500 text-white text-xs font-black tracking-wider shadow-md shadow-rose-500/25 hover:bg-rose-600 transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
            LIVE
          </Link>

          {playerSession ? (
            <div className="hidden sm:flex items-center gap-3">
              <Link
                href="/players/profile"
                className="text-sm font-black text-sky-700 hover:text-sky-900 transition-colors tracking-wide"
              >
                MY PROFILE
              </Link>
              <button
                onClick={async () => {
                  const res = await fetch("/api/players/logout", {
                    method: "POST",
                  });
                  if (res.ok) {
                    setPlayerSession(null);
                    window.location.reload();
                  }
                }}
                className="px-4 py-2 rounded-full bg-slate-100 border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-700 hover:text-rose-600 text-sm font-bold transition-all"
              >
                LOGOUT
              </button>
            </div>
          ) : (
            <Link
              href="/players/login"
              className="hidden sm:inline-block px-5 py-2 rounded-full bg-sky-50 border border-sky-200 hover:bg-sky-100 text-xs sm:text-sm font-bold text-sky-700 transition-all hover:scale-105"
            >
              LOGIN
            </Link>
          )}

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle Menu"
            className="p-2 rounded-xl border border-sky-200 bg-sky-50/70 hover:bg-sky-100 md:hidden text-slate-800 ml-1"
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-sky-100 bg-white/95 backdrop-blur-md overflow-hidden"
          >
            <div className="px-4 pt-4 pb-6 space-y-2 font-bold text-slate-600 text-sm">
              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`block py-2.5 px-3 rounded-xl transition-colors ${
                      isActive
                        ? "bg-sky-50 text-sky-700 font-extrabold"
                        : "hover:bg-amber-50/70 hover:text-slate-900"
                    }`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {link.label}
                  </Link>
                );
              })}

              {playerSession ? (
                <div className="border-t border-sky-100 pt-3 space-y-2">
                  <Link
                    href="/players/profile"
                    className="block py-2 px-3 rounded-xl text-sky-700 hover:bg-sky-50 transition-colors"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    MY PROFILE
                  </Link>
                  <button
                    onClick={async () => {
                      const res = await fetch("/api/players/logout", {
                        method: "POST",
                      });
                      if (res.ok) {
                        setPlayerSession(null);
                        setIsMobileMenuOpen(false);
                        window.location.reload();
                      }
                    }}
                    className="w-full text-left py-2 px-3 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    LOGOUT
                  </button>
                </div>
              ) : (
                <div className="border-t border-sky-100 pt-3 flex flex-col gap-2">
                  <Link
                    href="/players/login"
                    className="block py-2.5 px-3 rounded-xl bg-sky-50 text-sky-700 text-center font-extrabold border border-sky-200 hover:bg-sky-100 transition-colors"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    LOGIN
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
