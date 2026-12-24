"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, ArrowRight, ShieldAlert } from "lucide-react";
import { invalidateCached, SESSION_URL } from "@/lib/client-cache";

export default function PlayerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/players/email-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (res.ok && data.exists) {
        invalidateCached(SESSION_URL);
        router.push("/players/profile");
        router.refresh();
      } else if (res.ok && !data.exists) {
        setErrorMsg("No player found with that email address. Please register below.");
      } else {
        setErrorMsg(data.error || "Invalid email or login failure.");
      }
    } catch {
      setIsSubmitting(false);
      setErrorMsg("Something went wrong. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFFBF5] text-slate-900 overflow-hidden selection:bg-amber-300">
      {/* Left Visual Banner Section */}
      <div className="w-full lg:w-1/2 relative lg:min-h-screen flex flex-col justify-center px-5 py-5 lg:p-16 overflow-hidden bg-gradient-to-br from-amber-300 via-orange-400 to-red-600">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 80% 20%, rgba(255, 251, 245, 0.55), transparent 55%)",
          }}
        />

        {/* Content */}
        <div className="relative z-20 flex flex-col h-full justify-center max-w-xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex items-center gap-3 lg:gap-4 mb-3 lg:mb-6">
              <Link href="/">
                <div className="w-10 h-10 lg:w-12 lg:h-12 bg-white/95 rounded-2xl p-1.5 flex items-center justify-center cursor-pointer hover:scale-105 transition-all shadow-md">
                  <img
                    src="/evl-logo.png"
                    alt="EVL Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
              </Link>
              <span className="px-3.5 py-1 rounded-full bg-white/95 text-orange-700 font-black tracking-widest uppercase text-xs shadow-sm">
                EVL Player Portal
              </span>
            </div>

            <h1 className="text-3xl lg:text-6xl font-black text-slate-950 leading-[1.05] tracking-tighter lg:mb-4 italic uppercase">
              PLAYER&apos;S{" "}
              <br className="hidden lg:block" />
              <span className="text-white drop-shadow-sm">ARENA</span>
            </h1>

            <p className="hidden lg:block text-lg text-slate-950/85 font-semibold mb-8 max-w-sm">
              Your EVL journey starts here. Track your profile, auction
              standing, and tournament activity in one place.
            </p>
          </motion.div>
        </div>
      </div>

      {/* Right Login Form Section */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 lg:p-12 z-20 bg-[#FFFBF5] lg:min-h-screen overflow-y-auto">
        <div className="w-full max-w-md">
          <div className="bg-white border border-amber-200/80 rounded-3xl p-6 lg:p-10 shadow-[0_20px_50px_-15px_rgba(234,88,12,0.16)] relative overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 absolute top-0 left-0" />

            <div className="relative z-10 space-y-6">
              {/* Header */}
              <div className="mb-6 border-b border-slate-100 pb-5">
                <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-1">
                  Player Login
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Enter your registered email address to access your athlete workspace.
                </p>
              </div>

              {/* Banner Alerts */}
              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -10 }}
                    animate={{ opacity: 1, height: "auto", y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -10 }}
                    className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex gap-3 text-rose-700"
                  >
                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                    <div className="text-xs font-semibold leading-relaxed">
                      <span className="font-bold block uppercase tracking-wider text-[10px] mb-0.5">
                        Login Notice
                      </span>
                      {errorMsg}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email-Only Login Form */}
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label
                    htmlFor="player-email-login"
                    className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Mail className="w-5 h-5 text-slate-400" />
                    </div>
                    <input
                      id="player-email-login"
                      required
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full bg-amber-50/40 border border-slate-200 rounded-xl pl-12 pr-4 py-3.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 focus:bg-white transition-all text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black uppercase tracking-widest py-4 rounded-xl shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.01] active:scale-[0.98] flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span className="animate-pulse">Signing In...</span>
                  ) : (
                    <>
                      Sign In <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </form>

              {/* Footer Links */}
              <div className="text-center pt-4 border-t border-slate-100 flex flex-col gap-2 text-xs">
                <p className="text-slate-600 font-medium">
                  Don&apos;t have an account yet?{" "}
                  <Link
                    href={email.trim() ? `/register?email=${encodeURIComponent(email.trim())}` : "/register"}
                    className="text-orange-600 font-bold hover:text-orange-800 hover:underline transition-all"
                  >
                    Register as Player
                  </Link>
                </p>
                <Link
                  href="/"
                  className="text-slate-500 hover:text-slate-900 transition-colors font-semibold mt-2"
                >
                  ← Back to Home
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
