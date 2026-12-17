"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  Lock,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";

export default function PlayerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isApprovedError, setIsApprovedError] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg("");
    setIsApprovedError(false);

    try {
      const res = await fetch("/api/players/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (res.ok) {
        router.push("/players/profile");
        router.refresh();
      } else {
        if (res.status === 403 && data.error === "account not approved yet") {
          setIsApprovedError(true);
        } else {
          setErrorMsg(data.error || "Invalid credentials or login failure.");
        }
      }
    } catch (err) {
      setIsSubmitting(false);
      setErrorMsg("Something went wrong. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFFDF9] text-slate-900 overflow-hidden selection:bg-amber-200">
      {/* Left Visual Banner Section */}
      <div className="w-full lg:w-1/2 relative min-h-[280px] lg:min-h-screen flex flex-col justify-center p-8 lg:p-16 overflow-hidden bg-gradient-to-br from-sky-500 via-cyan-400 to-amber-300">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 80% 20%, rgba(254, 240, 138, 0.7), transparent 55%)",
          }}
        />
        <img
          src="https://images.unsplash.com/photo-1593786278855-87d21c0022d4?q=80&w=2000"
          alt="Volleyball court"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-15 mix-blend-multiply"
        />

        {/* Content */}
        <div className="relative z-20 flex flex-col h-full justify-center max-w-xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="flex items-center gap-4 mb-6">
              <Link href="/">
                <div className="w-12 h-12 bg-white/90 rounded-2xl p-1.5 flex items-center justify-center cursor-pointer hover:scale-105 transition-all shadow-md">
                  <img
                    src="/evl-hero.png"
                    alt="EVL Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
              </Link>
              <span className="px-3.5 py-1 rounded-full bg-white/85 text-sky-800 font-black tracking-widest uppercase text-xs shadow-sm">
                Season 3 Draft
              </span>
            </div>

            <h1 className="text-4xl lg:text-6xl font-black text-slate-900 leading-[1.05] tracking-tighter mb-4 italic uppercase">
              PLAYER&apos;S
              <br />
              <span className="text-white drop-shadow-sm">ARENA</span>
            </h1>

            <p className="text-base lg:text-lg text-slate-900/85 font-semibold mb-8 max-w-sm">
              Your EVL journey starts here. Track your profile, auction
              standing, and tournament activity in one place.
            </p>
          </motion.div>
        </div>
      </div>

      {/* Right Login Form Section */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 lg:p-12 z-20 bg-[#FFFDF9] min-h-screen overflow-y-auto">
        <div className="w-full max-w-md">
          <div className="bg-white border border-sky-100 rounded-3xl p-8 lg:p-10 shadow-[0_20px_50px_-15px_rgba(2,132,199,0.16)] relative overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-sky-500 via-cyan-400 to-amber-400 absolute top-0 left-0" />

            <div className="relative z-10 space-y-6">
              {/* Header */}
              <div className="mb-6 border-b border-slate-100 pb-5">
                <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-1">
                  Player Login
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Enter your credentials to access your athlete workspace.
                </p>
              </div>

              {/* Banner Alerts */}
              <AnimatePresence>
                {isApprovedError && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -10 }}
                    animate={{ opacity: 1, height: "auto", y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -10 }}
                    className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-amber-800"
                  >
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                    <div className="text-xs leading-relaxed">
                      <span className="font-bold block uppercase tracking-wider text-[10px] mb-0.5">
                        Approval Pending
                      </span>
                      Account not approved yet. Please wait for the tournament
                      administrators to verify your payment and registration.
                    </div>
                  </motion.div>
                )}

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
                        Authorization Error
                      </span>
                      {errorMsg}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Login Form */}
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2">
                    Email Address or Phone Number
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Mail className="w-5 h-5 text-slate-400" />
                    </div>
                    <input
                      required
                      type="text"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com or 10-digit phone"
                      className="w-full bg-sky-50/40 border border-slate-200 rounded-xl pl-12 pr-4 py-3.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all text-sm"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      Password
                    </label>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Lock className="w-5 h-5 text-slate-400" />
                    </div>
                    <input
                      required
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-sky-50/40 border border-slate-200 rounded-xl pl-12 pr-4 py-3.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-sky-600 hover:bg-sky-700 text-white font-black uppercase tracking-widest py-4 rounded-xl shadow-lg shadow-sky-600/25 transition-all hover:scale-[1.01] active:scale-[0.98] flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span className="animate-pulse">Authenticating...</span>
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
                    href="/register"
                    className="text-sky-600 font-bold hover:text-sky-800 hover:underline transition-all"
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
