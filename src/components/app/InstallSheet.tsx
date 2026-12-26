"use client";

import { useEffect, type ReactNode } from "react";
import { MoreHorizontal, MoreVertical, Share, SquarePlus, X } from "lucide-react";
import { closeInstallSheet, installApp, useAppInstall } from "@/lib/app-install";

const ICON = "inline w-5 h-5 mx-0.5 -mt-1 text-orange-600";

const APPLE_STEPS: ReactNode[] = [
  <>
    Tap <Share className={ICON} aria-hidden /> <b>Share</b>. If you don&apos;t see it, tap{" "}
    <MoreHorizontal className={ICON} aria-hidden /> <b>More</b> first.
  </>,
  <>
    Scroll down and tap <SquarePlus className={ICON} aria-hidden /> <b>Add to Home Screen</b>.
  </>,
  <>
    Keep <b>Open as Web App</b> on if you see it, then tap <b>Add</b>.
  </>,
];

const ANDROID_STEPS: ReactNode[] = [
  <>
    Tap the <MoreVertical className={ICON} aria-hidden /> <b>menu</b> in your browser.
  </>,
  <>
    Tap <b>Add to Home screen</b> or <b>Install app</b>.
  </>,
  <>
    Tap <b>Install</b> or <b>Add</b>.
  </>,
];

/** Shows how to add EVL to the home screen when the browser can't do it in one tap. */
export function InstallSheet() {
  const { phone, canPrompt } = useAppInstall();
  const steps = phone === "apple" ? APPLE_STEPS : ANDROID_STEPS;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeInstallSheet();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={closeInstallSheet}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Get the EVL app"
        className="relative w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-white border border-amber-200 rounded-3xl shadow-2xl p-5"
      >
        <div className="flex items-center gap-3">
          <img
            src="/icons/icon-192.png"
            alt=""
            className="w-14 h-14 rounded-2xl border border-amber-200"
          />
          <h2 className="flex-1 text-xl font-black uppercase">Get the EVL app</h2>
          <button
            type="button"
            onClick={closeInstallSheet}
            aria-label="Close"
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {canPrompt ? (
          <button
            type="button"
            onClick={installApp}
            className="evl-gold-btn mt-5 w-full min-h-12 rounded-xl uppercase"
          >
            Install
          </button>
        ) : (
          <>
            <ol className="mt-5 space-y-4">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-base font-medium text-slate-700 leading-6">
                  <span className="shrink-0 w-7 h-7 rounded-full bg-amber-400 text-slate-950 text-sm font-black flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-sm font-medium text-slate-500">
              Opened this from WhatsApp or Instagram? Open it in{" "}
              {phone === "apple" ? "Safari" : "Chrome"} first.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
