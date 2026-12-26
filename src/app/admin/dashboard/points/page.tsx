"use client";

import { useEffect, useState } from "react";
import { Trophy, Save } from "lucide-react";
import { adminFetch } from "@/lib/admin-fetch";

export default function PointsManagement() {
  const [standings, setStandings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await adminFetch<any[]>("/api/admin/standings");
      const sorted = data.sort((a, b) => (b.points || 0) - (a.points || 0));
      setStandings(sorted);
    } catch {
      setStandings([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleChange = (index: number, field: string, value: string) => {
    const newStandings = [...standings];
    newStandings[index] = {
      ...newStandings[index],
      [field]: parseInt(value) || 0,
    };
    setStandings(newStandings);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminFetch("/api/admin/standings", {
        method: "PUT",
        body: JSON.stringify(standings),
      });
      alert("Standings updated successfully!");
      await load();
    } catch (e: any) {
      alert(e.message);
    }
    setSaving(false);
  };

  const handleAutoCalculate = async () => {
    if (
      !confirm(
        "This will overwrite your manual changes with standings calculated from completed league matches. Knockout matches don't count. Are you sure?"
      )
    )
      return;
    setLoading(true);
    try {
      await adminFetch("/api/admin/standings", { method: "POST" });
      await load();
    } catch (e: any) {
      alert(e.message);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">MANUAL POINTS TABLE</h1>
        <div className="flex gap-3">
          <button
            onClick={handleAutoCalculate}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-800 font-bold rounded-xl text-sm transition-colors border border-slate-200 shadow-sm"
          >
            Auto-Calculate from League Matches
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-500 text-slate-950 font-black py-2 px-6 rounded-xl flex items-center gap-2 transition-colors disabled:opacity-50 shadow-sm"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-500">Loading standings...</div>
      ) : standings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <Trophy className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-slate-900 mb-2">Standings Empty</h3>
          <p className="text-slate-600">Add teams to the database first.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {["A", "B"].map((group) => (
            <div key={group} className="space-y-4">
              <h2 className="text-xl font-bold text-slate-900">GROUP {group}</h2>
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-amber-50/70 text-slate-700 uppercase text-xs font-black">
                      <th className="text-left p-4">Pos</th>
                      <th className="text-left p-4">Team</th>
                      <th className="text-center p-4">Played</th>
                      <th className="text-center p-4">Wins</th>
                      <th className="text-center p-4">Losses</th>
                      <th className="text-center p-4">Sets Won</th>
                      <th className="text-center p-4">Sets Lost</th>
                      <th className="text-center p-4 bg-amber-100/80 text-orange-800">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings
                      .map((row, idx) => ({ ...row, originalIndex: idx }))
                      .filter((row) => (row.team?.group_name || "A") === group)
                      .map((row, groupIdx) => (
                        <tr key={row.team_id} className="border-b border-slate-100 hover:bg-amber-50/40">
                          <td className="p-4 font-mono text-slate-500 font-bold">{groupIdx + 1}</td>
                          <td className="p-4 font-bold text-slate-900 whitespace-nowrap">{row.team?.name || "—"}</td>
                          <td className="p-2 text-center">
                            <input
                              type="number"
                              value={row.played}
                              onChange={(e) => handleChange(row.originalIndex, "played", e.target.value)}
                              className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-center text-slate-900 font-mono"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <input
                              type="number"
                              value={row.wins}
                              onChange={(e) => handleChange(row.originalIndex, "wins", e.target.value)}
                              className="w-16 bg-emerald-50 border border-emerald-200 rounded px-2 py-1 text-center text-emerald-700 font-mono font-bold"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <input
                              type="number"
                              value={row.losses}
                              onChange={(e) => handleChange(row.originalIndex, "losses", e.target.value)}
                              className="w-16 bg-rose-50 border border-rose-200 rounded px-2 py-1 text-center text-rose-700 font-mono font-bold"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <input
                              type="number"
                              value={row.sets_won}
                              onChange={(e) => handleChange(row.originalIndex, "sets_won", e.target.value)}
                              className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-center text-slate-900 font-mono"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <input
                              type="number"
                              value={row.sets_lost}
                              onChange={(e) => handleChange(row.originalIndex, "sets_lost", e.target.value)}
                              className="w-16 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-center text-slate-900 font-mono"
                            />
                          </td>
                          <td className="p-2 text-center bg-amber-50/60">
                            <input
                              type="number"
                              value={row.points}
                              onChange={(e) => handleChange(row.originalIndex, "points", e.target.value)}
                              className="w-16 bg-amber-50 border border-amber-300 rounded px-2 py-1 text-center font-black text-orange-700 font-mono"
                            />
                          </td>
                        </tr>
                      ))}
                    {standings.filter((row) => (row.team?.group_name || "A") === group).length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-500 italic">
                          No teams in Group {group}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
