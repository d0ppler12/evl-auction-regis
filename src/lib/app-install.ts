"use client";

import { useSyncExternalStore } from "react";

/** Chrome's event for showing its own install window; missing from TypeScript's DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

type AppInstallState = {
  /** The phone type, or null when the site can't or needn't be installed (computers, already installed). */
  phone: "apple" | "android" | null;
  /** Whether the browser can install the app in one tap. */
  canPrompt: boolean;
  cardDismissed: boolean;
  sheetOpen: boolean;
};

const DISMISSED_KEY = "evl_install_card_dismissed";

const SERVER_STATE: AppInstallState = {
  phone: null,
  canPrompt: false,
  cardDismissed: true,
  sheetOpen: false,
};

let promptEvent: BeforeInstallPromptEvent | null = null;
let state = typeof window === "undefined" ? SERVER_STATE : readInitialState();
const listeners = new Set<() => void>();

function readInitialState(): AppInstallState {
  let cardDismissed = false;
  try {
    cardDismissed = window.localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    // Storage can be blocked; show the card.
  }
  return { phone: detectPhone(), canPrompt: false, cardDismissed, sheetOpen: false };
}

function detectPhone(): AppInstallState["phone"] {
  const isInstalled =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (isInstalled) return null;
  if (/Android/.test(navigator.userAgent)) return "android";
  // iPads identify as Macs, but no Mac has a touch screen.
  const isIPad = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  return isIPad || /iPhone|iPad|iPod/.test(navigator.userAgent) ? "apple" : null;
}

function update(changes: Partial<AppInstallState>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  // Listen as soon as this file loads, because the browser sends the event only once.
  window.addEventListener("beforeinstallprompt", (event) => {
    if (state.phone !== "android") return; // computers keep the browser's own install button
    event.preventDefault();
    promptEvent = event as BeforeInstallPromptEvent;
    update({ canPrompt: true });
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    update({ phone: null, canPrompt: false, sheetOpen: false });
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAppInstall() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE
  );
}

/** Opens the phone's install window, or shows the steps when the browser has none. */
export async function installApp() {
  const event = promptEvent;
  if (!event) {
    update({ sheetOpen: true });
    return;
  }
  // The browser allows each event to be used only once.
  promptEvent = null;
  update({ canPrompt: false, sheetOpen: false });
  await event.prompt();
}

export function closeInstallSheet() {
  update({ sheetOpen: false });
}

export function dismissInstallCard() {
  try {
    window.localStorage.setItem(DISMISSED_KEY, "1");
  } catch {
    // Storage can be blocked; the card stays hidden until the next visit.
  }
  update({ cardDismissed: true });
}
