"use client";

export type AlertSettings = {
  /** Null follows every team. */
  team_id: string | null;
  match_alerts: boolean;
  sold_alerts: boolean;
};

const ALERTS_URL = "/api/public/alerts";
const SETTINGS_KEY = "evl_alert_settings";

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  team_id: null,
  match_alerts: true,
  sold_alerts: true,
};

/** False in iPhone browsers until the site is on the home screen, and inside apps like WhatsApp. */
export function canReceivePush() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function fetchAlertKey(): Promise<string | null> {
  const res = await fetch(ALERTS_URL);
  if (!res.ok) throw new Error(`Alert key request failed (${res.status})`);
  return (await res.json()).publicKey;
}

/** This phone's saved choices, or null when alerts are off. */
export async function readAlertSettings(): Promise<AlertSettings | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  if (Notification.permission !== "granted") return null;
  if (!(await registration?.pushManager.getSubscription())) return null;
  try {
    const saved = window.localStorage.getItem(SETTINGS_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

/** Must be called straight from a tap, or phones refuse to ask for permission. */
export async function turnOnAlerts(publicKey: string, settings: AlertSettings) {
  if ((await Notification.requestPermission()) !== "granted") return false;

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: publicKey,
    }));
  const res = await fetch(ALERTS_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription, ...settings }),
  });
  if (!res.ok) throw new Error(`Alert sign-up failed (${res.status})`);
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  return true;
}

export async function turnOffAlerts() {
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    // The server forgets a cancelled phone by itself, so a failed request here is harmless.
    await fetch(ALERTS_URL, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => {});
    await subscription.unsubscribe();
  }
  window.localStorage.removeItem(SETTINGS_KEY);
}
