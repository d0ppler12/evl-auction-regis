"use client";

import { useEffect, useState, useCallback } from "react";
import { Settings, Trophy, Save, RotateCcw, Archive, RefreshCw } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import { DEFAULT_SQUAD_SIZE, MAX_SQUAD_SIZE } from "@/lib/max-bid";
import { DEFAULT_REGISTRATION_LIMIT, MAX_REGISTRATION_LIMIT } from "@/lib/registration-limit";

function suggestNextSeason(current: string): string {
  const m = current.match(/(\d+)(?:\.(\d+))?$/);
  if (!m) return `${current} Next`;
  const major = parseInt(m[1], 10);
  const minor = m[2] !== undefined ? `.${m[2]}` : "";
  return current.replace(/(\d+)(?:\.(\d+))?$/, `${major + 1}${minor}`);
}

export default function SettingsManagement() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rollingOver, setRollingOver] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [seasonLabel, setSeasonLabel] = useState("EVL 4.0");
  const [auctionTitle, setAuctionTitle] = useState("EVL 4.0 MEGA AUCTION");
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [squadsPublished, setSquadsPublished] = useState(false);
  const [squadSize, setSquadSize] = useState(String(DEFAULT_SQUAD_SIZE));
  const [registrationLimit, setRegistrationLimit] = useState(String(DEFAULT_REGISTRATION_LIMIT));

  const [teams, setTeams] = useState<any[]>([]);
  const [archives, setArchives] = useState<any[]>([]);

  const [completedSeasonName, setCompletedSeasonName] = useState("EVL 4.0");
  const [nextSeasonName, setNextSeasonName] = useState("EVL 5.0");
  const [winnerTeamId, setWinnerTeamId] = useState("");
  const [runnerUpTeamId, setRunnerUpTeamId] = useState("");
  const [resetMatches, setResetMatches] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const data = await adminFetch<any>("/api/admin/settings");
      if (data.settings) {
        const label = data.settings.current_season_label || "EVL 4.0";
        setSeasonLabel(label);
        setAuctionTitle(data.settings.auction_title || `${label} MEGA AUCTION`);
        setRegistrationOpen(Boolean(data.settings.registration_open));
        setSquadsPublished(Boolean(data.settings.squads_published));
        setSquadSize(String(data.settings.squad_size));
        setRegistrationLimit(String(data.settings.registration_limit));
        setCompletedSeasonName(label);
        setNextSeasonName(suggestNextSeason(label));
      }
      setTeams(data.teams || []);
      setArchives(data.archives || []);
    } catch (err) {
      console.error("Failed loading settings:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { movedUp } = await adminFetch<{ movedUp: { full_name: string }[] }>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          current_season_label: seasonLabel,
          auction_title: auctionTitle,
          registration_open: registrationOpen,
          squads_published: squadsPublished,
          squad_size: Number(squadSize),
          registration_limit: Number(registrationLimit),
        }),
      });
      alert(
        "Season settings updated!" +
          (movedUp.length > 0
            ? `\n\nMoved up from the waitlist: ${movedUp.map((p) => p.full_name).join(", ")}`
            : "")
      );
      await loadData();
    } catch (err: any) {
      alert(err?.message || "Failed saving settings");
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshPastSeasons = async () => {
    setRefreshing(true);
    try {
      await adminFetch("/api/admin/past-seasons/refresh", { method: "POST" });
      alert("Past seasons refreshed! Reload the match page to see your changes.");
    } catch (err: any) {
      alert(err?.message || "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  };

  const handleRolloverSeason = async () => {
    if (!winnerTeamId || !runnerUpTeamId) {
      return alert("Please select both the Winner and Runner-Up team.");
    }
    if (winnerTeamId === runnerUpTeamId) {
      return alert("Winner and Runner-Up must be different teams.");
    }
    if (
      !confirm(
        `Archive "${completedSeasonName}" (saving standings, matches, player teams, and EVL honors) and reset squads/purses for "${nextSeasonName}"?`
      )
    ) {
      return;
    }

    setRollingOver(true);
    try {
      await adminFetch("/api/admin/settings", {
        method: "POST",
        body: JSON.stringify({
          action: "archive_and_reset_season",
          completed_season_name: completedSeasonName,
          next_season_name: nextSeasonName,
          winner_team_id: winnerTeamId,
          runner_up_team_id: runnerUpTeamId,
          reset_matches: resetMatches,
        }),
      });
      alert(`${completedSeasonName} archived cleanly! Ready for ${nextSeasonName}.`);
      setWinnerTeamId("");
      setRunnerUpTeamId("");
      await loadData();
    } catch (err: any) {
      alert(err?.message || "Season archive failed");
    } finally {
      setRollingOver(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500 font-bold">Loading Season Settings...</div>;
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            MULTI-SEASON SETTINGS
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Control registration status, current season branding, and one-click season rollover.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
        {/* Global Season & Registration Config */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-amber-200 rounded-3xl p-4 sm:p-8 shadow-sm space-y-5"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-orange-600">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 uppercase">
                Active Season Configuration
              </h2>
              <p className="text-xs text-slate-500">Applies dynamically across public pages</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Current Season Label
            </label>
            <input
              type="text"
              value={seasonLabel}
              onChange={(e) => setSeasonLabel(e.target.value)}
              placeholder="e.g. EVL 4.0"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Auction Banner Title
            </label>
            <input
              type="text"
              value={auctionTitle}
              onChange={(e) => setAuctionTitle(e.target.value)}
              placeholder="e.g. EVL 4.0 MEGA AUCTION"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="squad-size"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
            >
              Players Each Team Buys
            </label>
            <input
              id="squad-size"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={MAX_SQUAD_SIZE}
              value={squadSize}
              onChange={(e) => setSquadSize(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900 focus:border-orange-500 focus:outline-none"
            />
            <p className="mt-2 text-xs text-slate-600">
              Don&apos;t count a playing owner. Each team&apos;s maximum bid keeps back the base price
              for every place it still has to fill.
            </p>
          </div>

          <div>
            <label
              htmlFor="registration-limit"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
            >
              Player Limit This Season
            </label>
            <input
              id="registration-limit"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={MAX_REGISTRATION_LIMIT}
              value={registrationLimit}
              onChange={(e) => setRegistrationLimit(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900 focus:border-orange-500 focus:outline-none"
            />
            <p className="mt-2 text-xs text-slate-600">
              Players who register after this many join the waitlist, first come first served. A higher
              limit moves the first ones up. A lower limit doesn&apos;t remove anyone.
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
            <div>
              <p className="text-sm font-black text-slate-900">Player Registrations</p>
              <p className="text-xs text-slate-600">
                {registrationOpen
                  ? "Form at /register is OPEN for new players"
                  : "Form at /register is CLOSED (shows closed banner)"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRegistrationOpen((v) => !v)}
              className={`shrink-0 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                registrationOpen
                  ? "bg-emerald-500 text-white shadow-sm"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {registrationOpen ? "OPEN" : "CLOSED"}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-900">Auction Completed</p>
              <p className="text-xs text-slate-600">
                {squadsPublished
                  ? "Full squads show at /teams, and the home page links to teams and fixtures"
                  : "Turn on when the auction is over, to show full squads at /teams and a fixtures button on the home page"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSquadsPublished((v) => !v)}
              aria-pressed={squadsPublished}
              className={`shrink-0 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                squadsPublished
                  ? "bg-emerald-500 text-white shadow-sm"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {squadsPublished ? "YES" : "NO"}
            </button>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Season Settings"}
          </button>
        </form>

        {/* Archive & Next Season Rollover */}
        <div className="bg-white border border-amber-200 rounded-3xl p-4 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-600">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900 uppercase">
                Archive &amp; Start Next Season
              </h2>
              <p className="text-xs text-slate-500">
                Saves champions, rosters, standings &amp; matches into archives + player profiles, then resets teams for the next auction.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Season Finishing
              </label>
              <input
                type="text"
                value={completedSeasonName}
                onChange={(e) => setCompletedSeasonName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Next Season Label
              </label>
              <input
                type="text"
                value={nextSeasonName}
                onChange={(e) => setNextSeasonName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-700 mb-1.5">
                Champion (Winner)
              </label>
              <select
                value={winnerTeamId}
                onChange={(e) => setWinnerTeamId(e.target.value)}
                className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              >
                <option value="">Select Winner Team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-orange-700 mb-1.5">
                Runners Up (Finalist)
              </label>
              <select
                value={runnerUpTeamId}
                onChange={(e) => setRunnerUpTeamId(e.target.value)}
                className="w-full rounded-xl border border-orange-200 bg-orange-50/40 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              >
                <option value="">Select Runner-Up Team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-3 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={resetMatches}
              onChange={(e) => setResetMatches(e.target.checked)}
              className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            Clear current match schedule after archiving into History
          </label>

          <button
            type="button"
            onClick={handleRolloverSeason}
            disabled={rollingOver}
            className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-amber-400/25 disabled:opacity-60"
          >
            <Trophy className="w-4 h-4" />
            {rollingOver ? "Archiving Season..." : `Archive ${completedSeasonName} & Start ${nextSeasonName}`}
          </button>
        </div>
      </div>

      {/* Archived Seasons Overview */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Archive className="w-5 h-5 text-orange-600" />
          <h2 className="text-lg font-black text-slate-900 uppercase">
            Archived Seasons ({archives.length})
          </h2>
        </div>

        {archives.length > 0 && (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleRefreshPastSeasons}
              disabled={refreshing}
              className="min-h-11 shrink-0 px-5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-sm font-bold text-orange-700 flex items-center gap-2 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh past seasons"}
            </button>
            <p className="text-sm text-slate-600">
              Press this after changing past matches in the database, such as adding YouTube links.
            </p>
          </div>
        )}

        {archives.length === 0 ? (
          <p className="text-sm text-slate-500">No seasons archived yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {archives.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 uppercase">{a.season_name}</span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full uppercase">
                    Archived
                  </span>
                </div>
                <p className="text-xs font-bold text-amber-700">
                  Winner: {a.winner_team_name}
                </p>
                <p className="text-xs font-bold text-orange-700">
                  Runners Up: {a.runner_up_team_name}
                </p>
                <p className="text-[11px] text-slate-500">
                  Archived {a.archived_at ? new Date(a.archived_at).toLocaleDateString("en-GB") : "Season"}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
