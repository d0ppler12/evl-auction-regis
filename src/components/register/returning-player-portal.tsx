"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Hash,
  History,
  Loader2,
  Medal,
  Shirt,
  Trophy,
} from "lucide-react";
import { invalidateCached, PLAYERS_URL } from "@/lib/client-cache";
import { getPlayerHonors } from "@/lib/evl-honors";
import { formatDate, formatTime } from "@/lib/format-datetime";
import { JERSEY_SIZE_OPTIONS, JerseySizeChart } from "./jersey-size-chart";
import { WaitlistNotice, WaitlistResult } from "./waitlist-messages";

type ReturningStage = "player" | "jersey_prompt" | "jersey_edit" | "complete";

interface ReturningPlayerPortalProps {
  initialPlayer: any;
  seasonLabel: string;
  seasonFull: boolean;
  inputClass: string;
  onResetToLogin: () => void;
}

/** Older records can hold sizes that are no longer offered; leave those for the player to pick. */
function knownJerseySize(size?: string | null) {
  return JERSEY_SIZE_OPTIONS.some((opt) => opt.value === size) ? String(size) : "";
}

export function ReturningPlayerPortal({
  initialPlayer,
  seasonLabel,
  seasonFull,
  inputClass,
  onResetToLogin,
}: ReturningPlayerPortalProps) {
  const [player, setPlayer] = useState<any>(initialPlayer);
  const [stage, setStage] = useState<ReturningStage>("player");
  const [participateYes, setParticipateYes] = useState(
    initialPlayer?.confirmed_season === seasonLabel
  );
  const [showAllMatches, setShowAllMatches] = useState(false);

  const [jerseyName, setJerseyName] = useState(initialPlayer?.jersey_name || "");
  const [jerseySize, setJerseySize] = useState(knownJerseySize(initialPlayer?.jersey_size));
  const [jerseyNumber, setJerseyNumber] = useState(
    initialPlayer?.jersey_number !== null && initialPlayer?.jersey_number !== undefined
      ? String(initialPlayer.jersey_number)
      : ""
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const syncDraft = (p: any) => {
    setJerseyName(p?.jersey_name || "");
    setJerseySize(knownJerseySize(p?.jersey_size));
    setJerseyNumber(
      p?.jersey_number !== null && p?.jersey_number !== undefined
        ? String(p.jersey_number)
        : ""
    );
  };

  const handleConfirmParticipation = async () => {
    if (!participateYes || submitting) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/players/participate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to confirm participation.");
        return;
      }
      invalidateCached(PLAYERS_URL);
      setPlayer(data.player);
      syncDraft(data.player);
      setStage("jersey_prompt");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveJersey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/players/participate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_jersey",
          jersey_name: jerseyName,
          jersey_size: jerseySize,
          jersey_number: jerseyNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update jersey details.");
        return;
      }
      invalidateCached(PLAYERS_URL);
      setPlayer(data.player);
      syncDraft(data.player);
      setStage("complete");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const waitlisted = player?.status === "waitlisted";
  const honors = getPlayerHonors(player?.season_history, player?.previous_team?.name);
  const previousMatches: any[] = Array.isArray(player?.previous_matches)
    ? player.previous_matches
    : [];
  const visibleMatches = showAllMatches ? previousMatches : previousMatches.slice(0, 3);

  return (
    <motion.div
      key={stage}
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -16 }}
      className="relative z-10 space-y-6"
    >
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700"
        >
          {errorMsg}
        </div>
      )}

      {/* RETURNING PLAYER OVERVIEW + PARTICIPATION CHECKBOX */}
      {stage === "player" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-amber-50 border border-amber-200 shrink-0 shadow-sm">
                <img
                  src={
                    player.photo_url && player.photo_url !== "placeholder"
                      ? player.photo_url
                      : "/evl-logo.png"
                  }
                  alt={player.full_name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-widest mb-1">
                  Returning Player
                </span>
                <h3 className="text-2xl font-black text-slate-900 tracking-tight leading-tight">
                  {player.full_name}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {player.playing_position || "Player"}
                  {player.wing_building ? ` · Wing ${player.wing_building}` : ""}
                  {player.email ? ` · ${player.email}` : ""}
                </p>
              </div>
            </div>

            <div className="flex sm:flex-col sm:items-end gap-4 sm:gap-2 shrink-0 text-xs font-bold text-orange-600">
              <Link href="/players/profile" className="hover:text-orange-800 underline">
                My Profile
              </Link>
              <button
                type="button"
                onClick={onResetToLogin}
                className="hover:text-orange-800 underline"
              >
                Switch Email
              </button>
            </div>
          </div>

          {/* EVL 3.0 Honors */}
          {honors.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {honors.map((honor) => {
                const isWinner = honor.tone === "winner";
                return (
                  <span
                    key={honor.label}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border ${
                      isWinner
                        ? "bg-amber-100 border-amber-300 text-amber-900"
                        : "bg-slate-100 border-slate-300 text-slate-800"
                    }`}
                  >
                    {isWinner ? (
                      <Trophy className="w-3.5 h-3.5 text-amber-600" />
                    ) : (
                      <Medal className="w-3.5 h-3.5 text-orange-600" />
                    )}
                    {honor.label}
                  </span>
                );
              })}
            </div>
          )}

          {/* Previous Team + Jersey Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-900/75 mb-1.5">
                <Award className="w-3.5 h-3.5 text-amber-600" />
                EVL 3.0 Franchise & Price
              </div>
              {player.previous_team ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {player.previous_team.logo_url && (
                      <img
                        src={player.previous_team.logo_url}
                        alt={player.previous_team.name}
                        className="w-7 h-7 rounded-full object-contain bg-white border border-amber-200 shrink-0"
                      />
                    )}
                    <span className="font-black text-sm text-slate-900 truncate uppercase">
                      {player.previous_team.name}
                    </span>
                  </div>
                  <span className="text-xs font-black text-orange-700 whitespace-nowrap">
                    {player.previous_sold_price
                      ? `${Number(player.previous_sold_price).toLocaleString()} pts`
                      : "Drafted"}
                  </span>
                </div>
              ) : (
                <p className="text-xs font-semibold text-slate-600">
                  EVL 3.0 Registered Pool
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-orange-50/70 border border-orange-200 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-800 mb-1.5">
                <Shirt className="w-3.5 h-3.5 text-orange-600" />
                Current Jersey Details
              </div>
              <p className="font-black text-sm text-slate-900 uppercase">
                {player.jersey_name || player.full_name} · #{player.jersey_number ?? "—"}
              </p>
              <p className="text-xs font-semibold text-slate-600">
                Size: {player.jersey_size || "Not Set"}
              </p>
            </div>
          </div>

          {/* Past Matches */}
          {previousMatches.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <History className="w-3.5 h-3.5 text-orange-600" />
                  EVL 3.0 Past Matches ({previousMatches.length})
                </h4>
                {previousMatches.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMatches((v) => !v)}
                    className="text-xs font-bold text-orange-600 hover:underline"
                  >
                    {showAllMatches ? "Show Less" : "See All"}
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {visibleMatches.map((m) => {
                  const prevId = player.previous_team_id;
                  const isTeamA = Boolean(prevId && m.team_a_id === prevId);
                  const isCompleted = m.status === "completed";
                  const setsA = m.sets_team_a ?? 0;
                  const setsB = m.sets_team_b ?? 0;
                  const isWin = isCompleted && (isTeamA ? setsA > setsB : setsB > setsA);
                  return (
                    // A new tab, because leaving this page would lose the unfinished registration.
                    <Link
                      key={m.id}
                      href={`/match/${m.id}`}
                      prefetch={false}
                      target="_blank"
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 rounded-xl bg-slate-50 hover:bg-amber-50 border border-slate-200 px-3.5 py-2 text-xs transition-colors"
                    >
                      <div className="font-bold text-slate-800 truncate">
                        {m.team_a?.name || "Team A"}{" "}
                        <span className="text-slate-400 font-semibold">vs</span>{" "}
                        {m.team_b?.name || "Team B"}
                      </div>
                      <div className="flex items-center gap-2 text-slate-500 font-semibold shrink-0">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(m.match_date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTime(m.match_time)}
                        </span>
                        {isCompleted && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              isWin
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {isWin ? "WON" : "LOST"} · {setsA}-{setsB}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 shrink-0 text-orange-600 ml-auto" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Participate Checkbox (YES only) + Confirm Button */}
          <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/80 border-2 border-amber-300 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-lg font-black text-slate-900 tracking-tight uppercase">
                Do you want to participate in {seasonLabel}?
              </h4>
              {player.confirmed_season === seasonLabel && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase shrink-0">
                  {waitlisted ? "Waitlisted" : "Confirmed"}
                </span>
              )}
            </div>

            {seasonFull && player.confirmed_season !== seasonLabel && (
              <WaitlistNotice seasonLabel={seasonLabel} />
            )}

            <label className="flex items-center gap-3 rounded-xl bg-white border border-slate-200 hover:border-orange-400 px-4 py-3 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={participateYes}
                onChange={(e) => setParticipateYes(e.target.checked)}
                className="w-5 h-5 accent-orange-600 rounded cursor-pointer shrink-0"
              />
              <span className="text-sm font-black uppercase tracking-wider text-slate-900">
                Yes
              </span>
            </label>

            <button
              type="button"
              onClick={handleConfirmParticipation}
              disabled={!participateYes || submitting}
              className="w-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 disabled:opacity-45 disabled:pointer-events-none text-slate-950 font-black uppercase tracking-widest py-3.5 rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Confirming...
                </>
              ) : (
                <>
                  Confirm <Check className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* DO YOU WANT TO EDIT JERSEY DETAILS? */}
      {stage === "jersey_prompt" && (
        <div className="py-6 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center mx-auto text-amber-700">
            <Shirt className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-widest">
              {waitlisted
                ? `Number ${player.waitlist_position} on the ${seasonLabel} waitlist`
                : `${seasonLabel} Entry Confirmed`}
            </span>
            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tight">
              Do you want to edit jersey details?
            </h3>
            <p className="text-sm text-slate-600">
              Current kit details saved on your profile:
            </p>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 grid grid-cols-3 gap-2 max-w-md mx-auto">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Name</div>
              <div className="text-sm font-black text-slate-900 uppercase truncate">
                {player.jersey_name || "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Size</div>
              <div className="text-sm font-black text-slate-900">
                {player.jersey_size || "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">Number</div>
              <div className="text-sm font-black text-orange-600">
                #{player.jersey_number ?? "—"}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStage("jersey_edit");
              }}
              className="flex-1 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black uppercase tracking-widest py-3.5 rounded-xl shadow-md transition-all"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStage("complete");
              }}
              className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-black uppercase tracking-widest py-3.5 rounded-xl shadow-md transition-all"
            >
              No
            </button>
          </div>
        </div>
      )}

      {/* EDIT JERSEY DETAILS FORM */}
      {stage === "jersey_edit" && (
        <form onSubmit={handleSaveJersey} className="space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                Edit Jersey Details
              </h3>
              <p className="text-xs text-slate-500">
                Update your {seasonLabel} kit preferences.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setStage("jersey_prompt");
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
              Jersey Name <span className="text-rose-500 ml-0.5">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Shirt className="w-5 h-5 text-slate-400" />
              </div>
              <input
                required
                value={jerseyName}
                onChange={(e) => setJerseyName(e.target.value.toUpperCase())}
                type="text"
                placeholder="Name on back"
                className={`${inputClass} pl-12 pr-4 uppercase`}
              />
            </div>
          </div>

          <div className="flex gap-4">
            <div className="w-1/2">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                Size <span className="text-rose-500 ml-0.5">*</span>
              </label>
              <select
                required
                value={jerseySize}
                onChange={(e) => setJerseySize(e.target.value)}
                className={`${inputClass} px-4 appearance-none cursor-pointer`}
              >
                <option value="" disabled>
                  Size
                </option>
                {JERSEY_SIZE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-1/2">
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                No. <span className="text-rose-500 ml-0.5">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Hash className="w-4 h-4 text-slate-400" />
                </div>
                <input
                  required
                  value={jerseyNumber}
                  onChange={(e) => setJerseyNumber(e.target.value)}
                  type="number"
                  min={0}
                  max={999}
                  placeholder="10"
                  className={`${inputClass} pl-9 pr-2`}
                />
              </div>
            </div>
          </div>

          <JerseySizeChart />

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black uppercase tracking-widest py-4 rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                Save & Complete Registration <CheckCircle2 className="w-5 h-5" />
              </>
            )}
          </button>
        </form>
      )}

      {/* REGISTRATION COMPLETE */}
      {stage === "complete" && (
        <div className="text-center py-10 space-y-6">
          <div className="w-24 h-24 bg-emerald-50 border-2 border-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
            <CheckCircle2 className="w-12 h-12 text-emerald-600" />
          </div>

          <div>
            <h3 className="text-3xl font-black text-slate-900 uppercase tracking-tight mb-2">
              {waitlisted ? "YOU ARE ON THE WAITLIST" : "REGISTRATION COMPLETE"}
            </h3>
            <p className="text-slate-600 text-sm max-w-xs mx-auto">
              {waitlisted ? (
                <WaitlistResult position={player.waitlist_position} seasonLabel={seasonLabel} />
              ) : player.status === "approved" ? (
                <>
                  You are officially confirmed for{" "}
                  <strong className="text-slate-900">{seasonLabel}</strong>!
                </>
              ) : (
                <>
                  Your entry for{" "}
                  <strong className="text-slate-900">{seasonLabel}</strong> is saved and
                  waiting for admin approval.
                </>
              )}
            </p>
          </div>

          <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 text-left max-w-sm mx-auto space-y-2">
            <div>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">
                Player
              </p>
              <p className="text-lg font-black text-slate-900">{player.full_name}</p>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-200/70">
              <div>
                <p className="text-[10px] text-slate-500 font-bold uppercase">Jersey</p>
                <p className="text-xs font-black text-slate-900 uppercase truncate">
                  {player.jersey_name || "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 font-bold uppercase">Number</p>
                <p className="text-xs font-black text-orange-600">
                  #{player.jersey_number ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 font-bold uppercase">Size</p>
                <p className="text-xs font-black text-slate-900">
                  {player.jersey_size || "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/players/profile"
              className="flex-1 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black uppercase tracking-widest py-3.5 rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center text-xs"
            >
              VIEW PLAYER PROFILE
            </Link>
            <button
              type="button"
              onClick={onResetToLogin}
              className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-black uppercase tracking-widest py-3.5 rounded-xl transition-all text-xs"
            >
              BACK TO LOGIN
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
