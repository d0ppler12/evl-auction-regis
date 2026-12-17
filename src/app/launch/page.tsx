"use client";

import { useEffect, useState } from "react";
import { Bell, CalendarCheck, Check, Mail, MapPin, Sparkles, Youtube, Instagram } from "lucide-react";
import "./launch.css";

// Target: February 27, 2027 at 00:00:00 IST (+05:30)
const TARGET_TIMESTAMP = new Date("2027-02-27T00:00:00+05:30").getTime();

type TimeLeft = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLive: boolean;
};

function getTimeRemaining(): TimeLeft {
  const diff = TARGET_TIMESTAMP - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isLive: true };
  }
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isLive: false,
  };
}

function DecorativeVolleyball({
  tint,
  className,
}: {
  tint: "sunshine" | "aqua";
  className?: string;
}) {
  const tintHex = tint === "sunshine" ? "#FFD166" : "#00B4D8";
  const seamHex = tint === "sunshine" ? "#0B1F3A" : "#0B1F3A";
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="40" cy="40" r="35" fill="#FFFFFF" />
      <path
        d="M40 5A35 35 0 0 1 75 40C62 32 48 31 36 37C35 23 36 12 40 5Z"
        fill={tintHex}
        opacity="0.55"
      />
      <path
        d="M8 54A35 35 0 0 0 40 75C42 62 38 48 30 39C18 42 11 47 8 54Z"
        fill={tintHex}
        opacity="0.4"
      />
      <circle cx="40" cy="40" r="35" stroke={seamHex} strokeWidth="2.8" strokeOpacity="0.72" />
      <path
        d="M13 21C26 28 34 44 35 74"
        stroke={seamHex}
        strokeWidth="2.4"
        strokeOpacity="0.68"
        strokeLinecap="round"
      />
      <path
        d="M67 21C53 28 45 44 45 74"
        stroke={seamHex}
        strokeWidth="2.4"
        strokeOpacity="0.68"
        strokeLinecap="round"
      />
      <path
        d="M7 46C24 35 56 35 73 46"
        stroke={seamHex}
        strokeWidth="2.4"
        strokeOpacity="0.68"
        strokeLinecap="round"
      />
    </svg>
  );
}

const CONFETTI_PARTICLES = Array.from({ length: 24 }).map((_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const dist = 55 + (i % 4) * 28;
  return {
    id: i,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist - 30)}px`,
    rot: `${(i % 2 === 0 ? 1 : -1) * (140 + i * 18)}deg`,
    color: ["#00B4D8", "#FFD166", "#FF6B6B", "#0B1F3A", "#FFFFFF"][i % 5],
    isCircle: i % 3 === 0,
  };
});

export default function LaunchLandingPage() {
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);
  const [calendarSaved, setCalendarSaved] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifySubmitted, setNotifySubmitted] = useState(false);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);

  useEffect(() => {
    setTimeLeft(getTimeRemaining());
    const timer = setInterval(() => {
      setTimeLeft(getTimeRemaining());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleDownloadCalendar = () => {
    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Eternia Volleyball League//Launch//EN",
      "BEGIN:VEVENT",
      "UID:evl-launch-20270227@eterniavolleyball.com",
      "DTSTAMP:20261215T120000Z",
      "DTSTART;VALUE=DATE:20270227",
      "DTEND;VALUE=DATE:20270228",
      "SUMMARY:Eternia Volleyball League — Launch Day",
      "DESCRIPTION:Eternia Volleyball League returns on February 27, 2027. Stay tuned for player registrations!",
      "LOCATION:Eternia Arena",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "EVL-2027-Launch.ics";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setCalendarSaved(true);
    setTimeout(() => setCalendarSaved(false), 3500);
  };

  const handleNotifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail.trim()) return;
    // TODO: Wire email notification capture to a backend waitlist endpoint when ready
    setNotifySubmitted(true);
    setConfettiBurstKey((k) => k + 1);
    setNotifyEmail("");
    setTimeout(() => setNotifySubmitted(false), 4000);
  };

  const units = [
    {
      label: "DAYS",
      value: timeLeft ? String(timeLeft.days).padStart(2, "0") : "--",
      cardClass: "evl-card-days",
      barColor: "#00B4D8",
    },
    {
      label: "HOURS",
      value: timeLeft ? String(timeLeft.hours).padStart(2, "0") : "--",
      cardClass: "evl-card-hours",
      barColor: "#00B4D8",
    },
    {
      label: "MINUTES",
      value: timeLeft ? String(timeLeft.minutes).padStart(2, "0") : "--",
      cardClass: "evl-card-minutes",
      barColor: "#FFD166",
    },
    {
      label: "SECONDS",
      value: timeLeft ? String(timeLeft.seconds).padStart(2, "0") : "--",
      cardClass: "evl-card-seconds",
      barColor: "#FF6B6B",
    },
  ];

  return (
    <div className="evl-launch-root min-h-screen w-full max-w-[100vw] relative overflow-x-hidden flex flex-col justify-between selection:bg-[#FFD166] selection:text-[#0B1F3A]">
      {/* Subtle Noise / Grain Overlay (~3%) */}
      <div aria-hidden="true" className="evl-grain-overlay fixed inset-0 pointer-events-none z-[1]" />

      {/* Faint Corner Color Blobs (Decorative) */}
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div
          className="absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full blur-[110px] opacity-35"
          style={{ backgroundColor: "#00B4D8" }}
        />
        <div
          className="absolute -top-20 -right-24 w-[360px] h-[360px] rounded-full blur-[110px] opacity-25"
          style={{ backgroundColor: "#FFD166" }}
        />
        <div
          className="absolute -bottom-24 -right-20 w-[440px] h-[440px] rounded-full blur-[120px] opacity-25"
          style={{ backgroundColor: "#FF8E72" }}
        />
      </div>

      {/* Subtle White Volleyball Court Lines Pattern (~7% opacity) */}
      <svg
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-[0.07]"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
      >
        <rect x="80" y="70" width="1280" height="760" rx="36" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
        <line x1="720" y1="70" x2="720" y2="830" stroke="#FFFFFF" strokeWidth="3.5" strokeDasharray="14 12" />
        <line x1="460" y1="70" x2="460" y2="830" stroke="#FFFFFF" strokeWidth="2.5" />
        <line x1="980" y1="70" x2="980" y2="830" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="720" cy="450" r="110" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      </svg>

      {/* Floating Decorative Volleyballs & Sparkles */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {/* Top Left (also subtly visible on mobile) */}
        <div className="absolute top-[7%] left-[4%] sm:top-[12%] sm:left-[6%] opacity-75 sm:opacity-85 evl-drift-slow drop-shadow-[0_12px_18px_rgba(11,31,58,0.14)]">
          <DecorativeVolleyball tint="aqua" className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20" />
        </div>
        {/* Upper Mid Left */}
        <div
          className="hidden lg:block absolute top-[32%] left-[12%] opacity-75 evl-drift-medium drop-shadow-[0_10px_16px_rgba(11,31,58,0.12)]"
          style={{ animationDelay: "-1.8s" }}
        >
          <DecorativeVolleyball tint="sunshine" className="w-14 h-14" />
        </div>
        {/* Mid Left */}
        <div className="hidden lg:block absolute top-[48%] left-[3%] md:left-[5%] opacity-85 evl-drift-reverse drop-shadow-[0_12px_18px_rgba(11,31,58,0.14)]">
          <DecorativeVolleyball tint="sunshine" className="w-14 h-14 md:w-16 md:h-16" />
        </div>
        {/* Lower Left */}
        <div
          className="hidden md:block absolute bottom-[18%] left-[7%] lg:left-[11%] opacity-80 evl-drift-slow drop-shadow-[0_12px_18px_rgba(11,31,58,0.14)]"
          style={{ animationDelay: "-3.2s" }}
        >
          <DecorativeVolleyball tint="aqua" className="w-14 h-14 md:w-16 md:h-16" />
        </div>

        {/* Top Right (also subtly visible on mobile) */}
        <div className="absolute top-[8%] right-[4%] sm:top-[14%] sm:right-[7%] opacity-75 sm:opacity-85 evl-drift-reverse drop-shadow-[0_12px_18px_rgba(11,31,58,0.14)]">
          <DecorativeVolleyball tint="sunshine" className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16" />
        </div>
        {/* Upper Mid Right */}
        <div
          className="hidden lg:block absolute top-[34%] right-[11%] opacity-75 evl-drift-slow drop-shadow-[0_10px_16px_rgba(11,31,58,0.12)]"
          style={{ animationDelay: "-2.5s" }}
        >
          <DecorativeVolleyball tint="aqua" className="w-14 h-14" />
        </div>
        {/* Mid Right */}
        <div className="hidden lg:block absolute top-[56%] right-[4%] xl:right-[6%] opacity-85 evl-drift-medium drop-shadow-[0_12px_18px_rgba(11,31,58,0.14)]">
          <DecorativeVolleyball tint="aqua" className="w-16 h-16 md:w-20 md:h-20" />
        </div>
        {/* Lower Right */}
        <div
          className="hidden md:block absolute bottom-[16%] right-[6%] lg:right-[13%] opacity-80 evl-drift-reverse drop-shadow-[0_12px_18px_rgba(11,31,58,0.14)]"
          style={{ animationDelay: "-1.2s" }}
        >
          <DecorativeVolleyball tint="sunshine" className="w-14 h-14 md:w-[68px] md:h-[68px]" />
        </div>

        {/* Sparkles */}
        <div className="hidden md:block absolute top-[62%] left-[3%] text-[#FF6B6B]/60 evl-drift-medium">
          <Sparkles className="w-8 h-8" />
        </div>
        <div className="hidden lg:block absolute bottom-[28%] left-[19%] text-[#FFD166] opacity-85 evl-drift-slow">
          <Sparkles className="w-7 h-7 drop-shadow-sm" />
        </div>
        <div className="hidden lg:block absolute top-[24%] right-[18%] text-white/80 evl-drift-medium">
          <Sparkles className="w-7 h-7" />
        </div>
      </div>

      {/* Main Centered Stage */}
      <main className="relative z-10 w-full flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-3 pb-4 sm:pt-4 sm:pb-6">
        <div className="w-full max-w-4xl mx-auto text-center space-y-3 sm:space-y-4">
          {/* Hero Logo with Sun-Ray Burst, Blurred Sun Circle, Halo & Dashed Court Ring */}
          <div className="evl-enter evl-delay-0 flex flex-col items-center">
            <div className="relative flex items-center justify-center">
              {/* Slowly Rotating Sun-Ray Burst (120s loop, ~12% opacity) */}
              <div
                aria-hidden="true"
                className="evl-sun-rays absolute w-72 h-72 sm:w-[360px] sm:h-[360px] rounded-full pointer-events-none"
              />
              {/* Large Blurred Sun Circle Behind Logo */}
              <div
                aria-hidden="true"
                className="absolute w-64 h-64 sm:w-80 sm:h-80 rounded-full blur-2xl pointer-events-none"
                style={{
                  background:
                    "radial-gradient(circle, rgba(255, 209, 102, 0.85) 0%, rgba(255, 209, 102, 0.32) 45%, transparent 72%)",
                }}
              />
              {/* Soft Halo */}
              <div
                aria-hidden="true"
                className="absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-white/55 blur-xl pointer-events-none"
              />
              {/* Thin Dashed Court Ring */}
              <div
                aria-hidden="true"
                className="absolute w-36 h-36 sm:w-40 sm:h-40 rounded-full border-2 border-dashed border-[#0B1F3A]/25 pointer-events-none"
              />
              {/* Floating EVL Logo */}
              <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center evl-logo-float">
                <img
                  src="/evl-hero.png"
                  alt="Eternia Volleyball League"
                  className="w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(11,31,58,0.22)]"
                />
              </div>
            </div>
          </div>

          {/* Single Row Top Badges: Date Pill + Registrations Opening Soon */}
          <div className="evl-enter evl-delay-1 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/85 backdrop-blur-sm border border-[#0B1F3A]/15 text-[#0B1F3A] text-xs sm:text-sm font-bold tracking-[0.12em] uppercase shadow-[0_8px_20px_-8px_rgba(11,31,58,0.12)]">
              <CalendarCheck className="w-4 h-4 text-[#00B4D8]" aria-hidden="true" />
              FEB 27, 2027
            </span>

            <div
              className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full border-2 border-[#0B1F3A]/15 text-[#0B1F3A] shadow-[0_12px_26px_-8px_rgba(255,209,102,0.75)]"
              style={{
                background: "linear-gradient(135deg, #FFD166 0%, #FFE08A 55%, #FFB347 100%)",
              }}
            >
              <span aria-hidden="true" className="relative flex h-2.5 w-2.5">
                <span className="evl-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#E11D48]" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#E11D48]" />
              </span>
              <span className="text-xs sm:text-sm font-black uppercase tracking-[0.12em] text-[#0B1F3A]">
                REGISTRATIONS OPENING SOON
              </span>
              <Sparkles className="w-4 h-4 text-[#0B1F3A]" aria-hidden="true" />
            </div>
          </div>

          {/* Headline + Curved Trajectory Arc Behind Headline Only + Balanced 2-Line Paragraph */}
          <div className="relative space-y-2 pt-1">
            {/* Curved Dashed Trajectory Arc (passes strictly behind headline only, ~35% opacity) */}
            <svg
              aria-hidden="true"
              className="hidden sm:block absolute left-1/2 -translate-x-1/2 -top-4 w-[820px] max-w-[95vw] h-[140px] pointer-events-none -z-10 opacity-35"
              viewBox="0 0 820 140"
              fill="none"
            >
              <path
                d="M 10 120 Q 410 -10 810 95"
                stroke="#0B1F3A"
                strokeWidth="2.5"
                strokeDasharray="10 10"
                strokeLinecap="round"
              />
            </svg>

            <h1 className="evl-enter evl-delay-2 evl-hero-title font-black text-[#0B1F3A] uppercase italic tracking-tight">
              THE NEXT ERA OF{" "}
              <span className="relative inline-block">
                <span className="evl-headline-gradient">VOLLEYBALL</span>
                <span
                  aria-hidden="true"
                  className="evl-headline-underline block w-full mt-1"
                />
              </span>
            </h1>

            <p className="evl-enter evl-delay-3 text-sm sm:text-base text-[#0B1F3A] font-medium max-w-[560px] mx-auto leading-snug [text-wrap:balance]">
              Eternia Volleyball League returns on{" "}
              <strong className="font-bold">February 27, 2027</strong> — stay
              tuned for official player registration announcements.
            </p>
          </div>

          {/* Frosted Glass Countdown Cards (2x2 on mobile, single row with colons on desktop) */}
          <section
            aria-label="Countdown to February 27, 2027"
            className="evl-enter evl-delay-4 pt-1"
          >
            {timeLeft?.isLive ? (
              <div className="inline-flex flex-col items-center gap-2 px-10 py-6 rounded-[28px] bg-white/75 backdrop-blur-md border border-white/70 shadow-[0_18px_40px_-12px_rgba(11,31,58,0.12)]">
                <span className="text-xs font-black tracking-[0.12em] text-emerald-800 uppercase">
                  Countdown Complete
                </span>
                <span className="text-4xl sm:text-5xl font-black text-[#0B1F3A] uppercase italic tracking-tight">
                  WE ARE LIVE!
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-center gap-3 sm:gap-3.5 max-w-3xl mx-auto">
                {units.map((unit, idx) => (
                  <div key={unit.label} className="min-w-0 sm:flex sm:items-center sm:gap-3.5">
                    <div
                      className={`relative w-full sm:w-[144px] rounded-[24px] p-4 sm:p-5 overflow-hidden evl-sticker-card ${unit.cardClass}`}
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-2"
                        style={{ backgroundColor: unit.barColor }}
                      />
                      <div
                        key={`${unit.label}-${unit.value}`}
                        className="text-4xl sm:text-5xl md:text-[54px] font-black font-mono tabular-nums text-[#0B1F3A] leading-none tracking-tight pt-1 evl-digit-flip"
                      >
                        {unit.value}
                      </div>
                      <div className="mt-1.5 text-[11px] sm:text-xs font-bold tracking-[0.14em] text-[#0B1F3A]/80 uppercase">
                        {unit.label}
                      </div>
                    </div>

                    {idx < units.length - 1 && (
                      <div
                        aria-hidden="true"
                        className="hidden sm:flex flex-col gap-2.5 px-0.5"
                      >
                        <span className="w-2 h-2 rounded-full bg-[#0B1F3A]/45" />
                        <span className="w-2 h-2 rounded-full bg-[#0B1F3A]/45" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Primary CTA: Email Field + "Notify me" Sunshine Pill | Secondary: "Remind me" | Location Tag */}
          <div className="evl-enter evl-delay-5 flex flex-col items-center gap-2.5 pt-1">
            <div className="relative w-full max-w-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
              {/* CSS Confetti Burst on Email Submit */}
              {confettiBurstKey > 0 && (
                <div
                  key={confettiBurstKey}
                  aria-hidden="true"
                  className="absolute left-1/2 top-1/2 pointer-events-none z-30"
                >
                  {CONFETTI_PARTICLES.map((p) => (
                    <span
                      key={p.id}
                      className={`evl-confetti-piece absolute block ${
                        p.isCircle ? "w-2.5 h-2.5 rounded-full" : "w-2.5 h-1.5 rounded-sm"
                      }`}
                      style={
                        {
                          backgroundColor: p.color,
                          "--tx": p.tx,
                          "--ty": p.ty,
                          "--rot": p.rot,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
              )}

              <form
                onSubmit={handleNotifySubmit}
                className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <label htmlFor="launch-notify-email" className="sr-only">
                  Email address for registration updates
                </label>
                <div className="relative flex-1">
                  <Mail
                    className="w-4 h-4 text-[#0B1F3A]/65 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10"
                    aria-hidden="true"
                  />
                  <input
                    id="launch-notify-email"
                    type="email"
                    required
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    placeholder="Enter your email for launch alerts"
                    className="w-full h-12 rounded-full bg-white/90 backdrop-blur-sm border border-[#0B1F3A]/20 pl-10 pr-4 text-sm font-medium text-[#0B1F3A] placeholder:text-[#0B1F3A]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] focus-visible:border-[#00B4D8] shadow-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="evl-primary-sunshine-btn h-12 px-7 rounded-full font-black text-sm uppercase tracking-[0.12em] flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#00B4D8] shrink-0"
                >
                  {notifySubmitted ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      We&apos;ll notify you!
                    </>
                  ) : (
                    "Notify me"
                  )}
                </button>
              </form>

              {/* Secondary Outlined Button: Remind Me */}
              <button
                type="button"
                onClick={handleDownloadCalendar}
                className={`h-12 px-5 rounded-full font-bold text-xs uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] shrink-0 ${
                  calendarSaved
                    ? "bg-emerald-700 text-white border border-emerald-800"
                    : "bg-white/70 hover:bg-white text-[#0B1F3A] border-2 border-[#0B1F3A]/25"
                }`}
              >
                {calendarSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    SAVED
                  </>
                ) : (
                  <>
                    <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                    REMIND ME
                  </>
                )}
              </button>
            </div>

            {/* Plain Text Location Tag Below CTAs */}
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F3A] tracking-[0.12em] uppercase pt-0.5">
              <MapPin className="w-3.5 h-3.5 text-[#FF6B6B]" aria-hidden="true" />
              <span>ETERNIA ARENA · STAY TUNED</span>
            </p>
          </div>
        </div>
      </main>

      {/* Layered Sand Dune Waves (Aqua, Sunshine, Sand) with Slow Horizontal Drift + Footer */}
      <div className="relative z-10 w-full overflow-hidden">
        <div aria-hidden="true" className="relative w-full h-12 sm:h-16 overflow-hidden pointer-events-none">
          {/* Layer 1: Aqua Wave (38s drift) */}
          <div className="absolute bottom-0 left-0 w-[200%] h-full flex evl-wave-drift-1">
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none" className="w-1/2 h-full shrink-0 block">
              <path
                d="M0,32 C240,6 480,58 720,32 C960,6 1200,58 1440,32 L1440,64 L0,64 Z"
                fill="#90E0EF"
                fillOpacity="0.45"
              />
            </svg>
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none" className="w-1/2 h-full shrink-0 block">
              <path
                d="M0,32 C240,6 480,58 720,32 C960,6 1200,58 1440,32 L1440,64 L0,64 Z"
                fill="#90E0EF"
                fillOpacity="0.45"
              />
            </svg>
          </div>

          {/* Layer 2: Sunshine Wave (32s reverse drift) */}
          <div className="absolute bottom-0 left-0 w-[200%] h-full flex evl-wave-drift-2">
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none" className="w-1/2 h-full shrink-0 block">
              <path
                d="M0,40 C300,64 600,12 900,40 C1140,60 1320,24 1440,40 L1440,64 L0,64 Z"
                fill="#FFD166"
                fillOpacity="0.5"
              />
            </svg>
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none" className="w-1/2 h-full shrink-0 block">
              <path
                d="M0,40 C300,64 600,12 900,40 C1140,60 1320,24 1440,40 L1440,64 L0,64 Z"
                fill="#FFD166"
                fillOpacity="0.5"
              />
            </svg>
          </div>

          {/* Layer 3: Warm Sand Foreground Dune (40s drift) */}
          <div className="absolute bottom-0 left-0 w-[200%] h-full flex evl-wave-drift-3">
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none" className="w-1/2 h-full shrink-0 block">
              <path
                d="M0,46 C240,26 480,62 720,42 C960,22 1200,58 1440,46 L1440,64 L0,64 Z"
                fill="#FFF8E7"
              />
            </svg>
            <svg viewBox="0 0 1440 64" preserveAspectRatio="none" className="w-1/2 h-full shrink-0 block">
              <path
                d="M0,46 C240,26 480,62 720,42 C960,22 1200,58 1440,46 L1440,64 L0,64 Z"
                fill="#FFF8E7"
              />
            </svg>
          </div>
        </div>

        <footer className="bg-[#FFF8E7] px-4 sm:px-6 pb-4 pt-1 border-t border-[#0B1F3A]/8">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
            {/* Sponsor Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] font-bold text-[#0B1F3A]/75 uppercase tracking-[0.12em] mr-1">
                Partners
              </span>
              {[
                { src: "/wendys_logo.png", alt: "Wendy's" },
                { src: "/enser_logo.png", alt: "Enser" },
                { src: "/namhra_logo.png", alt: "Namhra Hospitality" },
              ].map((sponsor) => (
                <div
                  key={sponsor.alt}
                  className="bg-white rounded-full px-3.5 py-1 border border-[#0B1F3A]/10 shadow-[0_6px_16px_-6px_rgba(11,31,58,0.1)] flex items-center justify-center"
                >
                  <img
                    src={sponsor.src}
                    alt={sponsor.alt}
                    className="h-5 w-auto object-contain"
                  />
                </div>
              ))}
            </div>

            {/* Social Links + Launch Date */}
            <div className="flex items-center gap-3">
              <p className="text-[11px] font-bold text-[#0B1F3A]/80 uppercase tracking-[0.12em]">
                EVL · Feb 27, 2027
              </p>
              <a
                href="https://www.youtube.com/@EterniaVolleyball"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Eternia Volleyball League on YouTube"
                className="w-8 h-8 rounded-full bg-white border border-[#0B1F3A]/15 flex items-center justify-center text-[#0B1F3A] hover:bg-[#FFD166] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8]"
              >
                <Youtube className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Eternia Volleyball League on Instagram"
                className="w-8 h-8 rounded-full bg-white border border-[#0B1F3A]/15 flex items-center justify-center text-[#0B1F3A] hover:bg-[#FFD166] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8]"
              >
                <Instagram className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
