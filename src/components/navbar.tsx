"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  fetchCached,
  getCachedData,
  invalidateCached,
  prefetchRouteData,
  SESSION_URL,
} from "@/lib/client-cache";

export default function Navbar() {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(
    () => getCachedData<{ signedIn: boolean }>(SESSION_URL)?.signedIn ?? false
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCached<{ signedIn: boolean }>(SESSION_URL, {
      staleTimeMs: 60_000,
      persist: false,
    })
      .then((data) => {
        if (active) setSignedIn(Boolean(data?.signedIn));
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, []);

  const navLinks = [
    { href: "/", label: "HOME" },
    { href: "/teams", label: "TEAMS" },
    { href: "/players", label: "PLAYERS" },
    { href: "/points-table", label: "POINTS TABLE" },
    { href: "/fixtures", label: "FIXTURES" },
    // The page holds a whole season of matches, so load it only when it's opened.
    { href: "/past-seasons", label: "PAST SEASONS", prefetch: false },
  ];

  const isActiveLink = (href: string) =>
    pathname === href ||
    (href === "/past-seasons" && Boolean(pathname?.startsWith("/past-seasons/")));

  return (
    <nav className="sticky top-0 z-50 transition-all duration-300 border-b border-amber-200/80 bg-white/95 backdrop-blur-md shadow-[0_6px_24px_-10px_rgba(234,88,12,0.12)]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center relative">
            <Image
              src="/evl-logo.png"
              alt="EVL Logo"
              fill
              className="object-contain filter drop-shadow-[0_4px_10px_rgba(234,88,12,0.25)] group-hover:scale-105 transition-transform"
              sizes="56px"
              priority
            />
          </div>
          <span className="text-xl font-black italic tracking-tight text-slate-900 hidden sm:block uppercase">
            ETERNIA{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 via-orange-600 to-red-600 font-black">
              VOLLEYBALL
            </span>
          </span>
        </Link>

        {/* Desktop Links */}
        <div className="hidden lg:flex items-center gap-0.5 xl:gap-4 text-sm font-extrabold tracking-wide">
          {navLinks.map((link) => {
            const isActive = isActiveLink(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch={link.prefetch}
                onMouseEnter={() => prefetchRouteData(link.href)}
                onFocus={() => prefetchRouteData(link.href)}
                onTouchStart={() => prefetchRouteData(link.href)}
                className={`px-2.5 xl:px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black shadow-sm shadow-amber-500/20"
                    : "text-slate-700 hover:text-orange-600 hover:bg-amber-50/80"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/fixtures"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-black tracking-wider shadow-md shadow-red-600/25 hover:bg-red-700 transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            LIVE
          </Link>

          {signedIn ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/players/profile"
                className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black tracking-wider uppercase shadow-sm hover:brightness-105 transition-all"
              >
                MY PROFILE
              </Link>
              <button
                onClick={async () => {
                  const res = await fetch("/api/players/logout", {
                    method: "POST",
                  });
                  if (res.ok) {
                    invalidateCached(SESSION_URL);
                    setSignedIn(false);
                    window.location.reload();
                  }
                }}
                className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:border-red-300 hover:bg-red-50 text-slate-700 hover:text-red-700 text-xs font-bold transition-all"
              >
                LOGOUT
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/players/login"
                className="px-4 py-2 rounded-lg bg-white border border-amber-300 hover:bg-amber-50 text-xs font-black text-slate-900 uppercase tracking-wider transition-all"
              >
                LOGIN
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 text-xs font-black uppercase tracking-wider shadow-md shadow-amber-500/25 transition-all hover:scale-[1.02]"
              >
                REGISTER
              </Link>
            </div>
          )}

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle Menu"
            className="p-2 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 lg:hidden text-slate-900 ml-1"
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
            className="lg:hidden border-t border-amber-200/70 bg-white/95 backdrop-blur-md overflow-hidden"
          >
            <div className="px-4 pt-4 pb-6 space-y-2 font-bold text-slate-700 text-sm">
              {navLinks.map((link) => {
                const isActive = isActiveLink(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    prefetch={link.prefetch}
                    onTouchStart={() => prefetchRouteData(link.href)}
                    className={`block py-2.5 px-3 rounded-xl transition-colors ${
                      isActive
                        ? "bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black"
                        : "hover:bg-amber-50 hover:text-orange-700"
                    }`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {link.label}
                  </Link>
                );
              })}

              {signedIn ? (
                <div className="border-t border-amber-100 pt-3 space-y-2">
                  <Link
                    href="/players/profile"
                    className="block py-2.5 px-3 rounded-xl bg-amber-400 text-slate-950 font-black text-center"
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
                        invalidateCached(SESSION_URL);
                        setSignedIn(false);
                        setIsMobileMenuOpen(false);
                        window.location.reload();
                      }
                    }}
                    className="w-full text-left py-2 px-3 rounded-xl text-red-600 hover:bg-red-50 transition-colors"
                  >
                    LOGOUT
                  </button>
                </div>
              ) : (
                <div className="border-t border-amber-100 pt-3 grid grid-cols-2 gap-2">
                  <Link
                    href="/players/login"
                    className="block py-2.5 px-3 rounded-xl bg-white text-slate-900 text-center font-extrabold border border-amber-300 hover:bg-amber-50 transition-colors"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    LOGIN
                  </Link>
                  <Link
                    href="/register"
                    className="block py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-center font-black transition-colors"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    REGISTER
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
