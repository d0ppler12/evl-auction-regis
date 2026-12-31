"use client";

import { useEffect, useState, useRef } from "react";
import { CalendarDays, Plus, Pencil, Trash2, X } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";
import type { PosterStanding } from "@/lib/day-results-poster";
import { formatDate, formatTime } from "@/lib/format-datetime";
import { countSetsWon, formatSetScores, type SetScore } from "@/lib/set-scores";
import { getVideoButtons } from "@/lib/video-links";
import ClockTimeField from "@/components/fixtures/ClockTimeField";
import DayResultsButton from "@/components/fixtures/DayResultsButton";
import ShareResultButton from "@/components/fixtures/ShareResultButton";

// Read straight from the database, so a table corrected by hand is on the poster right away.
const loadAdminStandings = () => adminFetch<PosterStanding[]>("/api/admin/standings");

const formatClock = (timestamp: string) =>
  new Date(timestamp).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

const emptyForm = {
  team_a_id: "",
  team_b_id: "",
  match_date: "",
  match_time: "",
  venue: "Eternia Arena",
  status: "scheduled",
  sets_team_a: "0",
  sets_team_b: "0",
  set_scores: [] as { a: string; b: string }[],
  match_type: "league",
  bracket_round: "",
  video_urls: "",
};

export default function MatchManagement() {
  const [matches, setMatches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const teamsFetchedRef = useRef(false);
  const pageTopRef = useRef<HTMLDivElement>(null);

  const loadMatches = async () => {
    setLoading(true);
    try {
      const m = await adminFetch<any[]>("/api/admin/matches");
      setMatches(m);
    } catch {
      setMatches([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!teamsFetchedRef.current) {
      teamsFetchedRef.current = true;
      adminFetch<any[]>("/api/admin/teams")
        .then((all) => setTeams(all.filter((t) => t.playing_this_season)))
        .catch(() => {});
    }
    loadMatches();
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (match: any) => {
    setEditingId(match.id);
    setForm({
      team_a_id: match.team_a_id,
      team_b_id: match.team_b_id,
      match_date: match.match_date || "",
      match_time: match.match_time || "",
      venue: match.venue || "Eternia Arena",
      status: match.status || "scheduled",
      sets_team_a: String(match.sets_team_a || 0),
      sets_team_b: String(match.sets_team_b || 0),
      set_scores: (match.set_scores ?? []).map((set: SetScore) => ({
        a: String(set.a),
        b: String(set.b),
      })),
      match_type: match.match_type || "league",
      bracket_round: match.bracket_round || "",
      video_urls: (match.video_urls ?? []).join("\n"),
    });
    setShowForm(true);
    // The form opens above the list, out of view from a match further down.
    requestAnimationFrame(() => pageTopRef.current?.scrollIntoView({ block: "start" }));
  };

  // Saving answers with team ids only, so the names come from the list already loaded.
  const withTeams = (match: any) => ({
    ...match,
    team_a: teams.find((t) => t.id === match.team_a_id) ?? match.team_a,
    team_b: teams.find((t) => t.id === match.team_b_id) ?? match.team_b,
  });

  const handleSave = async () => {
    if (!form.team_a_id || !form.team_b_id) return alert("Select both teams");
    const filledSets = form.set_scores.filter((set) => set.a !== "" || set.b !== "");
    if (filledSets.some((set) => set.a === "" || set.b === "")) {
      return alert("Enter both teams' points for each set");
    }
    const setScores = filledSets.map((set) => ({ a: Number(set.a), b: Number(set.b) }));
    setSaving(true);
    try {
      const { video_urls, ...fields } = form;
      const savedVideoUrls = matches.find((m) => m.id === editingId)?.video_urls ?? [];
      const payload = {
        ...fields,
        // Sent only when edited, so saving never removes a link found since this page loaded.
        ...(form.status === "completed" &&
          video_urls !== savedVideoUrls.join("\n") && { video_urls }),
        sets_team_a: parseInt(form.sets_team_a),
        sets_team_b: parseInt(form.sets_team_b),
        set_scores: setScores,
        match_type: form.match_type,
        bracket_round: form.bracket_round || null,
      };

      if (editingId) {
        const updated = await adminFetch<any>(`/api/admin/matches/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setMatches((prev) =>
          prev.map((m) => (m.id === editingId ? withTeams({ ...m, ...updated }) : m))
        );
      } else {
        const created = await adminFetch<any>("/api/admin/matches", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setMatches((prev) => [withTeams(created), ...prev]);
      }
      setShowForm(false);
    } catch (e: any) {
      alert(e.message);
    }
    setSaving(false);
  };

  const handleDelete = async (match: any) => {
    const teamNames = `${match.team_a?.name || "TBD"} vs ${match.team_b?.name || "TBD"}`;
    const when = [
      match.match_date && formatDate(match.match_date),
      match.match_time && formatTime(match.match_time),
    ]
      .filter(Boolean)
      .join(", ");
    const lost =
      match.status === "scheduled"
        ? ""
        : match.status === "completed" && match.match_type !== "knockout"
          ? " Its score will be deleted and the points table will change."
          : " Its score will be deleted.";
    if (
      !confirm(`Delete ${teamNames}${when ? ` (${when})` : ""}?${lost} This can't be undone.`)
    ) {
      return;
    }

    setDeletingId(match.id);
    try {
      await adminFetch(`/api/admin/matches/${match.id}`, { method: "DELETE" });
      setMatches((prev) => prev.filter((m) => m.id !== match.id));
      if (editingId === match.id) {
        setShowForm(false);
        setEditingId(null);
      }
    } catch (e: any) {
      alert(e.message);
    }
    setDeletingId(null);
  };

  const enteredSets = form.set_scores
    .filter((set) => set.a !== "" && set.b !== "")
    .map((set) => ({ a: Number(set.a), b: Number(set.b) }));
  const setsWon = enteredSets.length > 0 ? countSetsWon(enteredSets) : null;

  const fieldClass =
    "bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-orange-500 focus:bg-white";

  return (
    <div ref={pageTopRef} className="scroll-mt-4 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          MATCH FIXTURES
        </h1>
        <button
          onClick={openAdd}
          className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2.5 px-4 rounded-xl flex items-center gap-2 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" /> Create Fixture
        </button>
      </div>

      <DayResultsButton
        matches={matches}
        loadStandings={loadAdminStandings}
        className="w-full sm:w-auto px-4"
      />

      {showForm && (
        <div className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <select
              value={form.team_a_id}
              onChange={(e) => setForm({ ...form, team_a_id: e.target.value })}
              className={fieldClass}
            >
              <option value="">Team A</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <select
              value={form.team_b_id}
              onChange={(e) => setForm({ ...form, team_b_id: e.target.value })}
              className={fieldClass}
            >
              <option value="">Team B</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={form.match_date}
              onChange={(e) => setForm({ ...form, match_date: e.target.value })}
              className={fieldClass}
            />
            <ClockTimeField
              value={form.match_time}
              onChange={(match_time) => setForm({ ...form, match_time })}
              className={fieldClass}
            />
            <input
              placeholder="Venue"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className={fieldClass}
            />
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={fieldClass}
            >
              <option value="scheduled">Scheduled</option>
              <option value="live">Live</option>
              <option value="completed">Completed</option>
            </select>
            <select
              value={form.match_type}
              onChange={(e) => setForm({ ...form, match_type: e.target.value })}
              className={fieldClass}
            >
              <option value="league">League Match</option>
              <option value="knockout">Knockout Match</option>
            </select>
            {form.match_type === "knockout" && (
              <select
                value={form.bracket_round}
                onChange={(e) => setForm({ ...form, bracket_round: e.target.value })}
                className={fieldClass}
              >
                <option value="">Select Round</option>
                <option value="quarter_final">Quarter Final</option>
                <option value="semi_final">Semi Final</option>
                <option value="final">Final</option>
              </select>
            )}
            <input
              type="number"
              placeholder="Sets Team A"
              aria-label="Sets won by Team A"
              value={setsWon ? setsWon.sets_team_a : form.sets_team_a}
              disabled={Boolean(setsWon)}
              onChange={(e) => setForm({ ...form, sets_team_a: e.target.value })}
              className={fieldClass}
            />
            <input
              type="number"
              placeholder="Sets Team B"
              aria-label="Sets won by Team B"
              value={setsWon ? setsWon.sets_team_b : form.sets_team_b}
              disabled={Boolean(setsWon)}
              onChange={(e) => setForm({ ...form, sets_team_b: e.target.value })}
              className={fieldClass}
            />
          </div>
          <div className="space-y-3">
            <p className="text-sm font-bold text-slate-700">
              Set scores{" "}
              <span className="font-medium text-slate-500">
                (sets won are counted from these)
              </span>
            </p>
            {form.set_scores.map((set, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-sm font-bold text-slate-600">
                  Set {index + 1}
                </span>
                {(["a", "b"] as const).map((team) => (
                  <input
                    key={team}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder={`Team ${team.toUpperCase()}`}
                    aria-label={`Set ${index + 1} points for Team ${team.toUpperCase()}`}
                    value={set[team]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        set_scores: form.set_scores.map((s, i) =>
                          i === index ? { ...s, [team]: e.target.value } : s
                        ),
                      })
                    }
                    className={`${fieldClass} w-24 min-w-0`}
                  />
                ))}
                <button
                  type="button"
                  aria-label={`Remove set ${index + 1}`}
                  onClick={() =>
                    setForm({
                      ...form,
                      set_scores: form.set_scores.filter((_, i) => i !== index),
                    })
                  }
                  className="p-3 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setForm({ ...form, set_scores: [...form.set_scores, { a: "", b: "" }] })
              }
              className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold py-2 px-4 rounded-xl border border-slate-200"
            >
              <Plus className="w-4 h-4" /> Add set score
            </button>
          </div>
          {editingId && form.status === "completed" && (
            <label className="block space-y-2">
              <span className="block text-sm font-bold text-slate-700">
                YouTube links{" "}
                <span className="font-medium text-slate-500">
                  (one on each line. For the live stream, pause where the match begins, click Share on a
                  computer and tick &quot;Start at&quot;. For highlights, paste the link without a
                  start time)
                </span>
              </span>
              <textarea
                rows={2}
                placeholder="https://youtu.be/...?t=1234"
                value={form.video_urls}
                onChange={(e) => setForm({ ...form, video_urls: e.target.value })}
                className={`${fieldClass} w-full`}
              />
            </label>
          )}
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2 px-6 rounded-xl"
            >
              {saving ? "Saving..." : "Save Fixture"}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2 px-6 rounded-xl border border-slate-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-500">Loading matches...</div>
      ) : matches.length === 0 && !showForm ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <CalendarDays className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-slate-900 mb-2">
            No Matches Scheduled
          </h3>
          <p className="text-slate-600">
            Create the first fixture to get started.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((m) => (
            <div
              key={m.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex justify-between items-center gap-3 shadow-sm hover:border-orange-300 transition-colors"
            >
              <div className="min-w-0">
                <p className="font-bold text-slate-900 text-lg leading-tight">
                  {m.team_a?.name || "TBD"} vs {m.team_b?.name || "TBD"}
                </p>
                <div className="flex gap-2 items-center mt-1">
                  <span
                    className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                      m.match_type === "knockout"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-orange-50 text-orange-700 border-orange-200"
                    }`}
                  >
                    {m.match_type === "knockout"
                      ? m.bracket_round?.replace("_", " ") || "Knockout"
                      : "League"}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                      m.status === "live"
                        ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
                        : m.status === "completed"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-2 font-medium">
                  {m.match_date} {m.match_time} · {m.venue}
                </p>
                {(m.status === "completed" || m.status === "live") && (
                  <p className="text-lg font-mono font-black text-emerald-600 mt-1">
                    {m.sets_team_a} - {m.sets_team_b}
                    {m.set_scores?.length > 0 && (
                      <span className="block text-xs font-bold text-slate-600">
                        {formatSetScores(m.set_scores)}
                      </span>
                    )}
                  </p>
                )}
                {m.started_at && (
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    First point {formatClock(m.started_at)}
                    {m.status === "completed" && m.ended_at && `, ended ${formatClock(m.ended_at)}`}
                  </p>
                )}
                {getVideoButtons(m.status === "completed" ? m.video_urls ?? [] : []).map(({ url, label }) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mr-4 inline-block py-1 text-xs font-bold text-orange-700 hover:underline"
                  >
                    {label}
                  </a>
                ))}
                {m.status === "completed" && (
                  <ShareResultButton match={{ ...m, date: m.match_date }} className="mt-3 px-4" />
                )}
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  onClick={() => openEdit(m)}
                  aria-label="Edit fixture"
                  className="p-3.5 sm:p-2 rounded-lg text-slate-500 hover:text-orange-700 hover:bg-amber-50 transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(m)}
                  disabled={deletingId === m.id}
                  aria-label="Delete fixture"
                  className="p-3.5 sm:p-2 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
