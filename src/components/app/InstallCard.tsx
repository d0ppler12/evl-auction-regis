"use client";

import { X } from "lucide-react";
import { dismissInstallCard, installApp, useAppInstall } from "@/lib/app-install";

/** Invites phone visitors to install EVL, until they install it or close the card. */
export default function InstallCard() {
  const { phone, cardDismissed } = useAppInstall();
  if (!phone || cardDismissed) return null;

  return (
    <section
      aria-label="Get the EVL app"
      className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-white p-3 shadow-sm"
    >
      <img
        src="/icons/icon-192.png"
        alt=""
        className="w-12 h-12 rounded-xl border border-amber-200 shrink-0"
      />
      <div className="flex-1 min-w-0">
        <p className="text-base font-black uppercase leading-tight">Get the EVL app</p>
        <p className="text-sm font-medium text-slate-600 leading-tight">
          Add it to your home screen
        </p>
      </div>
      <button
        type="button"
        onClick={installApp}
        className="evl-gold-btn shrink-0 min-h-11 px-4 rounded-xl text-sm uppercase"
      >
        Get
      </button>
      <button
        type="button"
        onClick={dismissInstallCard}
        aria-label="Hide this"
        className="shrink-0 -ml-1 -mr-1 w-10 h-11 flex items-center justify-center text-slate-500"
      >
        <X className="w-5 h-5" />
      </button>
    </section>
  );
}
