"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { installApp, useAppInstall } from "@/lib/app-install";
import { fetchCached } from "@/lib/client-cache";
import {
  canReceivePush,
  DEFAULT_ALERT_SETTINGS,
  fetchAlertKey,
  readAlertSettings,
  turnOffAlerts,
  turnOnAlerts,
  type AlertSettings,
} from "@/lib/push-client";

type Team = { id: string; name: string };

type Loaded = {
  /** Null when the site has no alert key yet. */
  publicKey: string | null;
  teams: Team[];
  isOn: boolean;
};

export function AlertsSheet({ onClose }: { onClose: () => void }) {
  const { phone } = useAppInstall();
  const [supported] = useState(canReceivePush);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [settings, setSettings] = useState<AlertSettings>(DEFAULT_ALERT_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (!supported) return;
    let active = true;
    Promise.all([
      fetchAlertKey(),
      fetchCached<Team[]>("/api/public/teams", { staleTimeMs: 300_000 }),
      readAlertSettings(),
    ])
      .then(([publicKey, teams, saved]) => {
        if (!active) return;
        if (saved) {
          // A team that isn't playing this season has no alerts, so go back to all teams.
          const isPlaying = teams.some((team) => team.id === saved.team_id);
          setSettings(isPlaying ? saved : { ...saved, team_id: null });
        }
        setLoaded({ publicKey, teams, isOn: Boolean(saved) });
      })
      .catch((err) => {
        console.error("Failed to load alerts:", err);
        if (active) setError("Alerts didn't load. Check your connection and try again.");
      });
    return () => {
      active = false;
    };
  }, [supported]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      console.error("Alert settings error:", err);
      setError("That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const save = (publicKey: string) =>
    run(async () => {
      if (await turnOnAlerts(publicKey, settings)) onClose();
      else {
        setError(
          "Notifications are blocked for EVL. Allow them in your phone or browser settings, then try again."
        );
      }
    });

  const turnOff = () =>
    run(async () => {
      await turnOffAlerts();
      onClose();
    });

  const renderContent = () => {
    if (!supported) {
      if (phone !== "apple") {
        return (
          <p className="mt-4 text-base font-medium text-slate-700">
            This browser can&apos;t show alerts. Open the site in Chrome and try again.
          </p>
        );
      }
      return (
        <>
          <p className="mt-4 text-base font-medium text-slate-700">
            On iPhone, alerts work only in the EVL app. Add it to your home screen, open it from
            there, then tap the bell.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              void installApp();
            }}
            className="evl-gold-btn mt-5 w-full min-h-12 rounded-xl uppercase"
          >
            Get the app
          </button>
        </>
      );
    }

    if (!loaded) {
      return error ? null : (
        <p role="status" className="mt-4 text-base font-medium text-slate-600">
          Loading...
        </p>
      );
    }

    const { publicKey, teams, isOn } = loaded;
    if (!publicKey) {
      return (
        <p className="mt-4 text-base font-medium text-slate-700">
          Alerts aren&apos;t available yet. Please check back soon.
        </p>
      );
    }

    return (
      <>
        <label className="mt-4 block text-sm font-bold text-slate-700">
          Team
          <select
            value={settings.team_id ?? ""}
            onChange={(e) => setSettings({ ...settings, team_id: e.target.value || null })}
            className="mt-1 w-full min-h-12 px-3 rounded-xl border border-amber-300 bg-white text-base font-bold text-slate-900"
          >
            <option value="">All teams</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-4 space-y-1">
          <Choice
            checked={settings.match_alerts}
            onChange={(match_alerts) => setSettings({ ...settings, match_alerts })}
            title="Match reminders"
            hint="One match before, or 30 minutes before for the day's first two matches"
          />
          <Choice
            checked={settings.sold_alerts}
            onChange={(sold_alerts) => setSettings({ ...settings, sold_alerts })}
            title="Auction sales"
            hint={
              settings.team_id
                ? "When your team buys a player"
                : "Every player sold, so expect a lot on auction day"
            }
          />
        </div>

        <button
          type="button"
          disabled={busy || !(settings.match_alerts || settings.sold_alerts)}
          onClick={() => save(publicKey)}
          className="evl-gold-btn mt-5 w-full min-h-12 rounded-xl uppercase disabled:opacity-50"
        >
          {isOn ? "Save" : "Turn on alerts"}
        </button>
        {isOn && (
          <button
            type="button"
            disabled={busy}
            onClick={turnOff}
            className="mt-2 w-full min-h-11 rounded-xl font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Turn off alerts
          </button>
        )}
      </>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Match alerts"
        className="relative w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-white border border-amber-200 rounded-3xl shadow-2xl p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-black uppercase">Match alerts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {renderContent()}
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

function Choice({
  checked,
  onChange,
  title,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  hint: string;
}) {
  return (
    <label className="flex items-center gap-3 min-h-14 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-6 h-6 shrink-0 accent-orange-600"
      />
      <span className="leading-tight">
        <span className="block text-base font-bold text-slate-900">{title}</span>
        <span className="block text-sm font-medium text-slate-600">{hint}</span>
      </span>
    </label>
  );
}
